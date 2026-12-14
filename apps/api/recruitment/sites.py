"""Backoffice API for sites (backoffice/sites.md), mounted at /api/backoffice/sites/. HR and
admins only: details, the late threshold, location, the manager team, closing and reopening."""

import logging
from datetime import time

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.authentication import staff
from accounts.models import StaffProfile
from accounts.services import send_reset_email
from employees import records
from employees.models import DAYS, Employee
from recruitment.models import Site, SiteChange
from recruitment.services import BANGKOK
from stations.backoffice import IsStationAdmin
from stations.models import Station

log = logging.getLogger(__name__)

# Staff who keep a site open (R12-Q3).
KEEPS_OPEN = (records.ACTIVE, records.UPCOMING, records.SUSPENDED)
DAY_LABEL = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."]


def _bad(code: str, detail: str, http_status=status.HTTP_409_CONFLICT, **extra):
    return Response({"code": code, "detail": detail, **extra}, status=http_status)


def _hm(t: time) -> str:
    return t.strftime("%H:%M")


def _staff_left(site: Site) -> int:
    people = Employee.objects.filter(site=site).prefetch_related("terms")
    return sum(1 for e in people if records.status_of(e) in KEEPS_OPEN)


def data(site: Site) -> dict:
    return {
        "id": site.code,
        "name": site.name,
        "address": site.area,
        "location": {"lat": site.lat, "lng": site.lng} if site.lat is not None and site.lng is not None else None,
        "hours": {
            "days": sorted(DAYS.index(d) for d in site.open_days if d in DAYS),
            "start": _hm(site.opens_at), "end": _hm(site.closes_at),
        },
        "late_threshold": site.late_after_minutes,
        "managers": sorted(p.code for p in site.managers.all()),
        "closed": {
            "at": site.closed_at.astimezone(BANGKOK).date(), "by": site.closed_by.name if site.closed_by else "",
        } if site.closed_at else None,
        "station_count": site.station_count,
        "history": [
            {"at": c.at.astimezone(BANGKOK).date(), "by": c.by.name, "text": c.text} for c in site.changes.all()
        ],
    }


def _sites():
    return Site.objects.prefetch_related("managers__user", "changes__by__user").select_related("closed_by__user").annotate(
        station_count=Count("stations", filter=Q(stations__revoked_at__isnull=True), distinct=True),
    )


def _people():
    return Employee.objects.filter(type=Employee.Type.PERMANENT).exclude(hold=Employee.Hold.TERMINATED)


def _candidates() -> list[dict]:
    """Who can join a site's team (R12-Q6): permanent staff, and backoffice accounts (every account
    is a permanent employee's, settings.md, though the demo accounts have no employee record)."""
    accounts = {p.code: p for p in StaffProfile.objects.select_related("user").filter(user__is_active=True)}
    out = {
        e.code: {"code": e.code, "name": f"{e.first_name} {e.last_name}", "email": e.email, "has_account": e.code in accounts}
        for e in _people()
    }
    for code, p in accounts.items():
        out.setdefault(code, {"code": code, "name": p.name, "email": p.user.email, "has_account": True})
    return sorted(out.values(), key=lambda x: x["code"])


def _fresh(code: str) -> Response:
    return Response({"site": data(_sites().get(code=code)), "candidates": _candidates()})


def _log(site: Site, profile: StaffProfile, text: str) -> None:
    SiteChange.objects.create(site=site, at=timezone.now(), by=profile, text=text)


class HoursSerializer(serializers.Serializer):
    days = serializers.ListField(child=serializers.IntegerField(min_value=0, max_value=6), allow_empty=False,
                                 error_messages={"empty": "เลือกวันเปิดอย่างน้อย 1 วัน"})
    start = serializers.TimeField(format="%H:%M", input_formats=["%H:%M"])
    end = serializers.TimeField(format="%H:%M", input_formats=["%H:%M"])

    def validate(self, v):
        if v["start"] == v["end"]:
            raise serializers.ValidationError({"end": "เวลาเปิดและเวลาปิดต้องไม่ตรงกัน"})
        return v


class SiteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    address = serializers.CharField(max_length=200, allow_blank=True, required=False, default="")
    lat = serializers.FloatField(min_value=-90, max_value=90, error_messages={"null": "ใส่พิกัด"})
    lng = serializers.FloatField(min_value=-180, max_value=180, error_messages={"null": "ใส่พิกัด"})
    hours = HoursSerializer()
    late_threshold = serializers.IntegerField(min_value=0, max_value=60)

    def validate_name(self, name):
        name = name.strip()
        others = Site.objects.exclude(pk=self.context.get("pk"))
        if any(s.name.strip() == name for s in others):
            raise serializers.ValidationError("มีสาขาชื่อนี้แล้ว")
        return name


def _apply(site: Site, v: dict) -> list[str]:
    """Writes the form to the site; returns what changed, for the history."""
    days = [DAYS[i] for i in sorted(set(v["hours"]["days"]))]
    new = {
        "name": v["name"], "area": v["address"].strip(), "lat": v["lat"], "lng": v["lng"],
        "open_days": days, "opens_at": v["hours"]["start"], "closes_at": v["hours"]["end"],
        "late_after_minutes": v["late_threshold"],
    }
    out = []
    if new["name"] != site.name:
        out.append(f'ชื่อเป็น "{new["name"]}"')
    if new["area"] != site.area:
        out.append("ที่อยู่")
    if (new["lat"], new["lng"]) != (site.lat, site.lng):
        out.append("พิกัด")
    if (days, new["opens_at"], new["closes_at"]) != (list(site.open_days), site.opens_at, site.closes_at):
        out.append(f"เวลาทำการเป็น {' '.join(DAY_LABEL[DAYS.index(d)] for d in days)} {_hm(new['opens_at'])}–{_hm(new['closes_at'])}")
    if new["late_after_minutes"] != site.late_after_minutes:
        out.append(f"เกณฑ์สายเป็น {new['late_after_minutes']} นาที")
    for k, val in new.items():
        setattr(site, k, val)
    return out


def _new_code() -> str:
    n = Site.objects.count() + 1
    while Site.objects.filter(code=f"site-{n}").exists():
        n += 1
    return f"site-{n}"


@api_view(["GET", "POST"])
@permission_classes([IsStationAdmin])
def site_list(request):
    """GET `{sites, candidates}`. POST the form `{name, address, lat, lng, hours, late_threshold}`:
    201 `{site, candidates}`, or 400 with field errors."""
    if request.method == "GET":
        return Response({"sites": [data(s) for s in _sites()], "candidates": _candidates()})
    body = SiteSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    profile = staff(request)
    with transaction.atomic():
        site = Site(code=_new_code())
        _apply(site, body.validated_data)
        site.save()
        _log(site, profile, "เพิ่มสาขา")
    res = _fresh(site.code)
    res.status_code = status.HTTP_201_CREATED
    return res


@api_view(["POST"])
@permission_classes([IsStationAdmin])
def save(request, code: str):
    """The same form as adding a site. A new late threshold counts from now on (sites.md)."""
    site = get_object_or_404(Site, code=code)
    body = SiteSerializer(data=request.data, context={"pk": site.pk})
    body.is_valid(raise_exception=True)
    with transaction.atomic():
        changed = _apply(site, body.validated_data)
        site.save()
        if changed:
            _log(site, staff(request), f"แก้{', '.join(changed)}")
    return _fresh(code)


class CodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=20)


@api_view(["POST"])
@permission_classes([IsStationAdmin])
def add_manager(request, code: str):
    """`{code}` of a permanent employee. Without a backoffice account, one is made with the site
    manager role and a set-password email goes out (R12-Q6). 409 `already_manager`, `email_taken`."""
    site = get_object_or_404(Site, code=code)
    body = CodeSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    code_ = body.validated_data["code"]
    e = _people().filter(code=code_).first()
    profile = StaffProfile.objects.select_related("user").filter(code=code_, user__is_active=True).first()
    if e is None and profile is None:
        return _bad("not_found", "ไม่พบพนักงานประจำคนนี้", status.HTTP_404_NOT_FOUND)
    if profile and site.managers.filter(pk=profile.pk).exists():
        return _bad("already_manager", "อยู่ในทีมผู้บริหารของสาขานี้แล้ว")
    name = profile.name if profile else f"{e.first_name} {e.last_name}"
    new_user = None
    with transaction.atomic():
        if profile is None:
            User = get_user_model()
            if User.objects.filter(Q(username__iexact=e.email) | Q(email__iexact=e.email)).exists():
                return _bad("email_taken", f"อีเมล {e.email} มีบัญชี backoffice อื่นใช้อยู่ แก้อีเมลของพนักงานก่อน")
            user = User(username=e.email, email=e.email, first_name=e.first_name, last_name=e.last_name)
            user.set_unusable_password()
            user.save()
            profile = StaffProfile.objects.create(user=user, code=e.code, role=StaffProfile.Role.MANAGER)
            new_user = user
            _log(site, staff(request), f"เพิ่ม{name}เข้าทีมผู้บริหาร และส่งอีเมลตั้งรหัสผ่าน")
        else:
            _log(site, staff(request), f"เพิ่ม{name}เข้าทีมผู้บริหาร")
        profile.sites.add(site)
    if new_user:
        # After the account is saved: a failed email leaves the account, and the new manager
        # can get another link with forgot password.
        try:
            send_reset_email(new_user)
        except Exception:
            log.exception("Set-password email to new manager %s failed", new_user.pk)
    return _fresh(code)


@api_view(["POST"])
@permission_classes([IsStationAdmin])
def remove_manager(request, code: str, manager: str):
    """409 `last_manager`: an open site keeps at least one manager. The account stays."""
    site = get_object_or_404(Site, code=code)
    profile = site.managers.filter(code=manager).select_related("user").first()
    if profile is None:
        return _bad("not_found", "ไม่พบผู้บริหารคนนี้ในทีม", status.HTTP_404_NOT_FOUND)
    if site.closed_at is None and site.managers.count() == 1:
        return _bad("last_manager", "เป็นผู้บริหารคนสุดท้ายของสาขาที่เปิดอยู่ เพิ่มคนใหม่ก่อนจึงเอาออกได้")
    with transaction.atomic():
        profile.sites.remove(site)
        _log(site, staff(request), f"เอา{profile.name}ออกจากทีมผู้บริหาร")
    return _fresh(code)


@api_view(["POST"])
@permission_classes([IsStationAdmin])
def close(request, code: str):
    """409 `has_staff` with `count` while anyone works there, starts soon or is suspended (R12-Q3).
    Revokes the site's stations."""
    profile = staff(request)
    with transaction.atomic():
        site = get_object_or_404(Site.objects.select_for_update(), code=code)
        if site.closed_at:
            return _bad("status_changed", "สาขานี้ปิดไปแล้ว")
        left = _staff_left(site)
        if left:
            return _bad("has_staff", f"ยังมีพนักงาน {left} คนในสาขานี้ ย้ายหรือเลิกจ้างก่อนจึงปิดได้", count=left)
        now = timezone.now()
        Station.objects.filter(site=site, revoked_at__isnull=True).update(revoked_at=now, revoked_by=profile.user)
        site.closed_at, site.closed_by = now, profile
        site.save(update_fields=["closed_at", "closed_by"])
        _log(site, profile, "ปิดสาขา ยกเลิกเครื่อง Station ทั้งหมด")
    return _fresh(code)


@api_view(["POST"])
@permission_classes([IsStationAdmin])
def reopen(request, code: str):
    """Stations need setting up again."""
    with transaction.atomic():
        site = get_object_or_404(Site.objects.select_for_update(), code=code)
        if site.closed_at is None:
            return _bad("status_changed", "สาขานี้เปิดอยู่แล้ว")
        site.closed_at, site.closed_by = None, None
        site.save(update_fields=["closed_at", "closed_by"])
        _log(site, staff(request), "เปิดสาขากลับ")
    return _fresh(code)

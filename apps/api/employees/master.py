"""Backoffice API for users and Master data (backoffice/settings.md), mounted at
/api/backoffice/settings/. Admins only. Every change answers with the whole page's data."""

from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from accounts import services as accounts
from accounts.authentication import IsBackofficeUser, staff
from accounts.models import StaffProfile
from employees import records
from employees.models import Employee, HourlyRate, LeaveQuota, Position, PositionChange
from recruitment.models import Site
from recruitment.services import BANGKOK, bangkok_today

Role = StaffProfile.Role
ROLE_LABEL = {Role.ADMIN: "แอดมินระบบ", Role.HR: "HR", Role.MANAGER: "ผู้บริหารสถานที่"}
RATE_MAX = Decimal(1000)
NAME_MAX = 40


class IsAdmin(IsBackofficeUser):
    """Admins only; HR and site managers do not see this page (A1, R2-Q7)."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        if staff(request).role != Role.ADMIN:
            raise PermissionDenied("หน้านี้สำหรับแอดมินระบบ")
        return True


def _bad(code: str, detail: str, http_status=status.HTTP_409_CONFLICT):
    return Response({"code": code, "detail": detail}, status=http_status)


def _day(at):
    return at.astimezone(BANGKOK).date() if at else None


def _history(changes):
    return [{"at": _day(c.at), "by": c.by.name if c.by else "ระบบ", "text": c.text} for c in changes]


# --- Reading -----------------------------------------------------------------------------

def _user(p: StaffProfile) -> dict:
    return {
        "code": p.code,
        "name": p.name,
        "email": p.user.email,
        "role": p.role,
        "invite_sent_at": _day(p.invited_at),
        "password_set": p.user.has_usable_password(),
        "last_login_at": _day(p.user.last_login),
        "disabled": {"at": _day(p.disabled_at), "by": p.disabled_by.name if p.disabled_by else ""} if p.disabled_at else None,
        "history": _history(p.changes.all()),
    }


def _candidates() -> list[dict]:
    """Permanent staff without a login (R16-Q1)."""
    taken = set(StaffProfile.objects.values_list("code", flat=True))
    people = Employee.objects.filter(type=Employee.Type.PERMANENT).exclude(hold=Employee.Hold.TERMINATED).order_by("code")
    return [{"code": e.code, "name": f"{e.first_name} {e.last_name}", "email": e.email} for e in people if e.code not in taken]


def _rates() -> list[dict]:
    rows: dict[tuple, list] = {}
    for r in HourlyRate.objects.select_related("site", "position", "set_by__user").order_by("effective_from"):
        rows.setdefault((r.site.code, r.position.code), []).append({
            "rate": float(r.rate), "from": r.effective_from,
            "by": r.set_by.name if r.set_by else "ระบบ", "at": _day(r.set_at) or r.effective_from,
        })
    return [{"site_id": s, "position_id": p, "changes": c} for (s, p), c in rows.items()]


def payload() -> dict:
    q = LeaveQuota.objects.select_related("updated_by__user").first()
    profiles = StaffProfile.objects.select_related("user", "disabled_by__user").prefetch_related("changes__by__user").order_by("code")
    return {
        "users": [_user(p) for p in profiles],
        "candidates": _candidates(),
        "positions": [
            {"id": p.code, "name": p.name, "inactive": not p.is_active, "history": _history(p.changes.all())}
            for p in Position.objects.prefetch_related("changes__by__user")
        ],
        "rates": _rates(),
        "quotas": records.quotas(),
        "quotas_updated": {"at": _day(q.updated_at), "by": q.updated_by.name if q.updated_by else ""} if q and q.updated_at else None,
    }


@api_view(["GET"])
@permission_classes([IsAdmin])
def settings_data(request):
    """`{users, candidates, positions, rates, quotas, quotas_updated}`."""
    return Response(payload())


# --- Users -------------------------------------------------------------------------------

class RoleSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=[Role.ADMIN, Role.HR], error_messages={"invalid_choice": "เลือก HR หรือแอดมินระบบ"})


class NewUserSerializer(RoleSerializer):
    code = serializers.CharField(max_length=20)


@api_view(["POST"])
@permission_classes([IsAdmin])
def add_user(request):
    """`{code, role}`: a permanent employee without a login gets one as HR or admin, and a
    set-password email (R16-Q1). Site managers get theirs on the sites page (R12-Q6)."""
    body = NewUserSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    v = body.validated_data
    e = Employee.objects.filter(code=v["code"], type=Employee.Type.PERMANENT).exclude(hold=Employee.Hold.TERMINATED).first()
    if e is None:
        return _bad("not_found", "ไม่พบพนักงานประจำคนนี้", status.HTTP_404_NOT_FOUND)
    if StaffProfile.objects.filter(code=e.code).exists():
        return _bad("has_account", "พนักงานคนนี้มีบัญชีอยู่แล้ว")
    if accounts.email_taken(e.email):
        return _bad("email_taken", f"อีเมล {e.email} มีบัญชีอื่นใช้อยู่ แก้อีเมลของพนักงานก่อน")
    with transaction.atomic():
        profile = accounts.create_account(e, v["role"], staff(request), f"เพิ่มบัญชี role {ROLE_LABEL[v['role']]} ส่งอีเมลตั้งรหัสผ่าน")
    accounts.invite(profile)
    res = Response(payload(), status=status.HTTP_201_CREATED)
    return res


def _active_admins():
    return StaffProfile.objects.filter(role=Role.ADMIN, user__is_active=True)


def _guard_admin(me: StaffProfile, target: StaffProfile):
    """Nobody disables or demotes themself, and one active admin always stays (settings.md)."""
    if target.pk == me.pk:
        return _bad("self", "แก้ role หรือปิดบัญชีของตัวเองไม่ได้ ให้แอดมินคนอื่นทำ")
    if target.role == Role.ADMIN and target.user.is_active and _active_admins().count() == 1:
        return _bad("last_admin", "ต้องมีแอดมินที่ใช้งานอย่างน้อย 1 คน")
    return None


@api_view(["POST"])
@permission_classes([IsAdmin])
def user_action(request, code: str, action: str):
    """`role` `{role}` between HR and admin, `resend`, `disable`, `enable`.
    409 `self`, `last_admin`, `manager_role`, `password_set`, `status_changed`."""
    me = staff(request)
    with transaction.atomic():
        target = get_object_or_404(StaffProfile.objects.select_for_update().select_related("user"), code=code)
        if action == "role":
            body = RoleSerializer(data=request.data)
            body.is_valid(raise_exception=True)
            role = body.validated_data["role"]
            if target.role == Role.MANAGER:
                return _bad("manager_role", "role ของผู้บริหารสถานที่จัดการที่หน้าสถานที่")
            if role == target.role:
                return _bad("status_changed", f"เป็น {ROLE_LABEL[role]} อยู่แล้ว")
            if (bad := _guard_admin(me, target)) is not None:
                return bad
            target.role = role
            target.save(update_fields=["role"])
            accounts.log_change(target, me, f"เปลี่ยน role เป็น {ROLE_LABEL[role]}")
        elif action == "resend":
            if target.user.has_usable_password():
                return _bad("password_set", "ตั้งรหัสผ่านแล้ว ถ้าลืมให้ใช้ลืมรหัสผ่านที่หน้าเข้าสู่ระบบ")
            accounts.log_change(target, me, "ส่งอีเมลตั้งรหัสผ่านอีกครั้ง")
        elif action == "disable":
            if not target.user.is_active:
                return _bad("status_changed", "บัญชีนี้ปิดอยู่แล้ว")
            if (bad := _guard_admin(me, target)) is not None:
                return bad
            # The next request from their browser is refused (IsBackofficeUser checks is_active).
            target.user.is_active = False
            target.user.save(update_fields=["is_active"])
            target.disabled_at, target.disabled_by = timezone.now(), me
            target.save(update_fields=["disabled_at", "disabled_by"])
            accounts.log_change(target, me, "ปิดบัญชี")
        elif action == "enable":
            if target.user.is_active:
                return _bad("status_changed", "บัญชีนี้เปิดอยู่แล้ว")
            target.user.is_active = True
            target.user.save(update_fields=["is_active"])
            target.disabled_at, target.disabled_by = None, None
            target.save(update_fields=["disabled_at", "disabled_by"])
            accounts.log_change(target, me, "เปิดบัญชี")
        else:
            return _bad("not_found", "ไม่พบคำสั่งนี้", status.HTTP_404_NOT_FOUND)
    if action == "resend" and not accounts.invite(target):
        return _bad("email_failed", "ส่งอีเมลไม่ได้ ลองใหม่อีกครั้ง", status.HTTP_502_BAD_GATEWAY)
    return Response(payload())


# --- Positions ---------------------------------------------------------------------------

class NameSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=NAME_MAX, error_messages={
        "blank": "กรอกชื่อตำแหน่ง", "required": "กรอกชื่อตำแหน่ง", "max_length": f"ไม่เกิน {NAME_MAX} ตัวอักษร",
    })

    def validate_name(self, name):
        name = name.strip()
        if any(p.name.strip() == name for p in Position.objects.exclude(pk=self.context.get("pk"))):
            raise serializers.ValidationError("มีตำแหน่งชื่อนี้แล้ว")
        return name


def _position_log(p, by, text):
    PositionChange.objects.create(position=p, at=timezone.now(), by=by, text=text)


def _new_position_code() -> str:
    n = Position.objects.count() + 1
    while Position.objects.filter(code=f"pos-{n}").exists():
        n += 1
    return f"pos-{n}"


@api_view(["POST"])
@permission_classes([IsAdmin])
def add_position(request):
    """`{name}`, unique, up to 40 characters."""
    body = NameSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    with transaction.atomic():
        p = Position.objects.create(code=_new_position_code(), name=body.validated_data["name"])
        _position_log(p, staff(request), "เพิ่มตำแหน่ง")
    return Response(payload(), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAdmin])
def position_action(request, code: str, action: str):
    """`rename` `{name}`, `deactivate` (not offered for new hires; people in it keep it, R16-Q2), `activate`."""
    p = get_object_or_404(Position, code=code)
    me = staff(request)
    if action == "rename":
        body = NameSerializer(data=request.data, context={"pk": p.pk})
        body.is_valid(raise_exception=True)
        old, p.name = p.name, body.validated_data["name"]
        if old != p.name:
            p.save(update_fields=["name"])
            _position_log(p, me, f"เปลี่ยนชื่อจาก {old}")
    elif action in ("deactivate", "activate"):
        active = action == "activate"
        if p.is_active == active:
            return _bad("status_changed", "ตำแหน่งนี้เปิดใช้งานอยู่แล้ว" if active else "ตำแหน่งนี้ปิดใช้งานอยู่แล้ว")
        p.is_active = active
        p.save(update_fields=["is_active"])
        _position_log(p, me, "เปิดใช้งาน" if active else "ปิดใช้งาน")
    else:
        return _bad("not_found", "ไม่พบคำสั่งนี้", status.HTTP_404_NOT_FOUND)
    return Response(payload())


# --- Hourly rates ------------------------------------------------------------------------

class RateKeySerializer(serializers.Serializer):
    site = serializers.SlugRelatedField(slug_field="code", queryset=Site.objects.all())
    position = serializers.SlugRelatedField(slug_field="code", queryset=Position.objects.all())
    # "from" is a Python keyword: the field is read from the body by hand below.


class RateSerializer(RateKeySerializer):
    rate = serializers.DecimalField(max_digits=8, decimal_places=2, min_value=Decimal("0.01"), max_value=RATE_MAX, error_messages={
        "invalid": "กรอกตัวเลขมากกว่า 0 ทศนิยมไม่เกิน 2 ตำแหน่ง", "max_decimal_places": "ทศนิยมไม่เกิน 2 ตำแหน่ง",
        "min_value": "กรอกตัวเลขมากกว่า 0", "max_value": f"ไม่เกิน {RATE_MAX} บาท",
    })


def _from(request):
    f = serializers.DateField(error_messages={"invalid": "เลือกวันที่มีผล", "null": "เลือกวันที่มีผล"})
    try:
        return f.run_validation(request.data.get("from"))
    except serializers.ValidationError as e:
        raise serializers.ValidationError({"from": e.detail})


@api_view(["POST"])
@permission_classes([IsAdmin])
def set_rate(request):
    """`{site, position, rate, from}`: from today on, never back (R16-Q3). It replaces any rate set
    for that day or later. Terms already approved keep their locked rate (R3-Q3)."""
    body = RateSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    v, start = body.validated_data, _from(request)
    if start < bangkok_today():
        raise serializers.ValidationError({"from": ["ย้อนหลังไม่ได้ เลือกวันนี้หรือหลังจากนี้"]})
    with transaction.atomic():
        HourlyRate.objects.filter(site=v["site"], position=v["position"], effective_from__gte=start).delete()
        HourlyRate.objects.create(site=v["site"], position=v["position"], rate=v["rate"], effective_from=start,
                                  set_by=staff(request), set_at=timezone.now())
    return Response(payload())


@api_view(["POST"])
@permission_classes([IsAdmin])
def cancel_rate(request):
    """`{site, position, from}`: only a rate set ahead, not yet in effect. 409 `in_effect`."""
    body = RateKeySerializer(data=request.data)
    body.is_valid(raise_exception=True)
    v, start = body.validated_data, _from(request)
    if start <= bangkok_today():
        return _bad("in_effect", "อัตรานี้มีผลแล้ว ยกเลิกไม่ได้ ตั้งอัตราใหม่แทน")
    deleted, _ = HourlyRate.objects.filter(site=v["site"], position=v["position"], effective_from=start).delete()
    if not deleted:
        return _bad("status_changed", "ไม่พบอัตรานี้ อาจถูกยกเลิกไปแล้ว")
    return Response(payload())


# --- Leave quotas ------------------------------------------------------------------------

class QuotaSerializer(serializers.Serializer):
    sick = serializers.IntegerField(min_value=records.LEAVE_QUOTA["sick"], max_value=365)
    personal = serializers.IntegerField(min_value=records.LEAVE_QUOTA["personal"], max_value=365)
    vacation = serializers.IntegerField(min_value=records.LEAVE_QUOTA["vacation"], max_value=365)

    def to_internal_value(self, data):
        try:
            return super().to_internal_value(data)
        except serializers.ValidationError as e:
            # "ไม่น้อยกว่า N วันตามกฎหมาย" instead of DRF's wording.
            raise serializers.ValidationError({
                k: [f"ไม่น้อยกว่า {records.LEAVE_QUOTA[k]} วันตามกฎหมาย" if "greater" in str(m) else
                    "ไม่เกิน 365 วัน" if "less" in str(m) else "กรอกจำนวนวันเป็นเลขเต็ม" for m in msgs]
                for k, msgs in e.detail.items()
            })


@api_view(["POST"])
@permission_classes([IsAdmin])
def set_quotas(request):
    """`{sick, personal, vacation}`, never under the legal minimums; counts for this year at once."""
    body = QuotaSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    q = LeaveQuota.objects.first() or LeaveQuota()
    for k, n in body.validated_data.items():
        setattr(q, k, n)
    q.updated_at, q.updated_by = timezone.now(), staff(request)
    q.save()
    return Response(payload())

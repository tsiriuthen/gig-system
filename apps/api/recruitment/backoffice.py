"""Backoffice API for applications: the list, one application, and what HR and managers do to it."""

from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.models import Position
from employees.services import rate_info
from recruitment import review
from recruitment.models import Application, ApplicationEvent, Site
from recruitment.services import bangkok_today

Status = Application.Status
PAGE_SIZES = (10, 20, 50)
TABS = [*Status.values, "all"]


def _site(site):
    return site and {"id": site.code, "name": site.name}


def _dt(value):
    return value and timezone.localtime(value).isoformat()


def row(app: Application) -> dict:
    return {
        "id": app.pk,
        "no": app.application_no,
        "first_name": app.first_name,
        "last_name": app.last_name,
        "nickname": app.nickname,
        "phone": app.phone,
        "email": app.email,
        "preferred_sites": [_site(s) for s in app.sites.all()],
        "days": app.days,
        "time_slots": app.time_slots,
        "applied_at": _dt(app.created_at),
        "status": app.status,
        # When it reached this status: how long it has been waiting.
        "since": _dt(app.status_changed_at),
        "employment_site": _site(app.employment_site),
        "returned": app.status == Status.REVIEWING and app.returned_at is not None,
    }


def detail(app: Application, profile) -> dict:
    sub = app.subdistrict
    employment = None
    if app.employment_site_id:
        employment = {
            "site": _site(app.employment_site),
            "start": app.employment_start.isoformat(),
            "end": app.employment_end.isoformat(),
            "position": {"id": app.employment_position.code, "name": app.employment_position.name},
            "note": app.employment_note,
            "rate": rate_info(app.employment_site, app.employment_position, bangkok_today()),
        }
    employee = getattr(app, "employee", None)
    if employee:
        last_link = employee.pin_tokens.first()
        employee = {
            "code": employee.code,
            # The wage locked for the term this application started.
            "hourly_rate": str(employee.terms.first().rate),
            "pin_set": employee.pin_set_at is not None,
            "pin_email": last_link and {
                "sent": last_link.email_sent_at is not None,
                "at": _dt(last_link.email_sent_at or last_link.created_at),
                "to": employee.email,
            },
        }
    return {
        **row(app),
        "birth_date": app.birth_date.isoformat(),
        "id_card": app.id_card,
        "race": app.race,
        "nationality": app.nationality,
        "religion": app.religion,
        "address": {
            "line1": app.address_line1,
            "line2": app.address_line2,
            "subdistrict": sub.name,
            "district": sub.district.name,
            "province": sub.district.province.name,
            "zip": app.zipcode,
        },
        "has_vehicle": app.has_vehicle,
        "vehicle": app.vehicle,
        "experience": app.experience,
        "employment": employment,
        "returned_info": app.returned_at and {
            "by": app.returned_by.name if app.returned_by else "",
            "reason": app.returned_reason,
            "at": _dt(app.returned_at),
        },
        "reject_reason": app.reject_reason,
        "employee": employee,
        "history": [
            {"at": _dt(e.at), "by": _by(e), "text": e.text}
            for e in app.events.all()
        ],
        "actions": review.actions(profile, app),
    }


def _by(event):
    if event.actor:
        return event.actor.name
    return "ผู้สมัคร" if event.kind == ApplicationEvent.Kind.SUBMITTED else "ระบบ"


def _get(request, pk) -> Application:
    """404 for one the user may not see, so a manager cannot tell it exists."""
    qs = review.visible(request.user.staff).select_related(
        "employment_site", "employment_position", "returned_by__user",
        "subdistrict__district__province", "employee",
    ).prefetch_related(
        "sites", Prefetch("events", ApplicationEvent.objects.select_related("actor__user")),
    )
    return get_object_or_404(qs, pk=pk)


def _detail_response(request, pk, **extra):
    return Response({**detail(_get(request, pk), request.user.staff), **extra})


@api_view(["GET"])
def applications(request):
    """One page of applications for a tab.

    Query: `status` (reviewing, awaiting_approval, hired, rejected or all; default all), `q`,
    `preferred_site` (repeatable), `site` (the top-bar site: where it was sent, or where the
    applicant wants to work while it is still with HR), `page`, `page_size` (10, 20 or 50).
    `counts` are per tab with the same search and filters.
    """
    profile = request.user.staff
    params = request.query_params
    tab = params.get("status", "all")
    if tab not in TABS:
        return Response({"status": [f"เลือกได้: {', '.join(TABS)}"]}, status=status.HTTP_400_BAD_REQUEST)

    qs = review.search(review.visible(profile), params.get("q", ""))
    if preferred := params.getlist("preferred_site"):
        qs = qs.filter(pk__in=Application.objects.filter(sites__code__in=preferred).values("pk"))
    if site := params.get("site"):
        qs = qs.filter(
            pk__in=Application.objects.filter(status=Status.REVIEWING, sites__code=site).values("pk")
        ) | qs.exclude(status=Status.REVIEWING).filter(employment_site__code=site)

    counts = dict.fromkeys(TABS, 0)
    for value in qs.values_list("status", flat=True):
        counts[value] += 1
        counts["all"] += 1

    if tab != "all":
        qs = qs.filter(status=tab)
    # Ones still waiting for someone: longest wait first. The rest: newest first [proposed].
    qs = qs.order_by("status_changed_at", "pk") if tab in Application.OPEN else qs.order_by("-created_at", "-pk")

    try:
        page_size = int(params.get("page_size", PAGE_SIZES[0]))
        page = max(1, int(params.get("page", 1)))
    except ValueError:
        page_size, page = 0, 1
    if page_size not in PAGE_SIZES:
        return Response({"page_size": [f"เลือกได้: {PAGE_SIZES}"]}, status=status.HTTP_400_BAD_REQUEST)
    total = counts[tab]
    page = min(page, max(1, -(-total // page_size)))
    items = qs.select_related("employment_site").prefetch_related("sites")[(page - 1) * page_size : page * page_size]
    return Response({
        "count": total,
        "page": page,
        "page_size": page_size,
        "counts": counts,
        "results": [row(a) for a in items],
    })


@api_view(["GET"])
def summary(request):
    """The number on the "ใบสมัคร" menu (C3)."""
    return Response({"waiting": review.waiting_count(request.user.staff)})


@api_view(["GET"])
def options(request):
    """What the employment form needs in one call: every position (switched-off ones flagged, so
    a sent-back application can still show the one it had), every rate change per site and
    position, and who approves for each site."""
    from accounts.models import StaffProfile
    from employees.models import HourlyRate

    rates = {}
    for r in HourlyRate.objects.select_related("site", "position").order_by("effective_from"):
        key = (r.site.code, r.position.code)
        rates.setdefault(key, {"site_id": key[0], "position_id": key[1], "changes": []})
        rates[key]["changes"].append({"rate": float(r.rate), "from": r.effective_from.isoformat()})
    managers = {}
    for profile in StaffProfile.objects.filter(role=StaffProfile.Role.MANAGER, user__is_active=True).select_related("user").prefetch_related("sites"):
        for site in profile.sites.all():
            managers.setdefault(site.code, []).append(profile.name)
    return Response({
        "positions": [{"id": p.code, "name": p.name, "inactive": not p.is_active} for p in Position.objects.all()],
        "rates": list(rates.values()),
        "managers": {code: ", ".join(names) for code, names in managers.items()},
    })


@api_view(["GET"])
def application(request, pk):
    return _detail_response(request, pk)


class EmploymentSerializer(serializers.Serializer):
    site = serializers.SlugRelatedField(
        slug_field="code", queryset=Site.objects.all(),
        error_messages={"required": "เลือกสาขา", "null": "เลือกสาขา", "does_not_exist": "ไม่พบสาขานี้"},
    )
    start = serializers.DateField(error_messages={"required": "เลือกวันเริ่ม", "null": "เลือกวันเริ่ม", "invalid": "วันที่ไม่ถูกต้อง"})
    end = serializers.DateField(error_messages={"required": "เลือกวันสิ้นสุด", "null": "เลือกวันสิ้นสุด", "invalid": "วันที่ไม่ถูกต้อง"})
    position = serializers.SlugRelatedField(
        slug_field="code", queryset=Position.objects.filter(is_active=True),
        error_messages={"required": "เลือกตำแหน่ง", "null": "เลือกตำแหน่ง", "does_not_exist": "ตำแหน่งนี้ถูกปิดใช้งาน เลือกตำแหน่งอื่น"},
    )
    note = serializers.CharField(
        max_length=500, required=False, allow_blank=True, default="",
        error_messages={"max_length": "หมายเหตุไม่เกิน 500 ตัวอักษร"},
    )

    def validate(self, data):
        errors = {}
        if data["start"] < bangkok_today():
            errors["start"] = "วันเริ่มต้องไม่ก่อนวันนี้"
        if data["end"] < data["start"]:
            errors["end"] = "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม"
        if rate_info(data["site"], data["position"], bangkok_today())["current"] is None:
            errors["position"] = review.MESSAGES[review.NO_RATE]
        if errors:
            raise serializers.ValidationError(errors)
        return data


class ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(
        max_length=500,
        error_messages={"required": "ใส่เหตุผล", "blank": "ใส่เหตุผล", "max_length": "เหตุผลไม่เกิน 500 ตัวอักษร"},
    )


def _action(request, pk, run, serializer=None):
    _get(request, pk)  # 404 before anything for one the user may not see
    kwargs = {}
    if serializer:
        data = serializer(data=request.data)
        data.is_valid(raise_exception=True)
        kwargs = data.validated_data
    result = run(request.user.staff, pk, **kwargs)
    if isinstance(result, tuple):
        return _detail_response(request, pk, pin_email_sent=result[1])
    return _detail_response(request, pk)


@api_view(["POST"])
def send(request, pk):
    """HR sends it to a site's managers with the employment. 400 with field errors."""
    return _action(request, pk, review.send, EmploymentSerializer)


@api_view(["POST"])
def recall(request, pk):
    return _action(request, pk, review.recall)


@api_view(["POST"])
def send_back(request, pk):
    """The manager does not approve. Body: `{reason}`."""
    return _action(request, pk, review.send_back, ReasonSerializer)


@api_view(["POST"])
def reject(request, pk):
    """HR does not hire. Body: `{reason}`."""
    return _action(request, pk, review.reject, ReasonSerializer)


@api_view(["POST"])
def approve(request, pk):
    """The manager approves. `pin_email_sent` false: hired, but the PIN email did not go out."""
    return _action(request, pk, review.approve)


@api_view(["POST"])
def resend_pin_email(request, pk):
    return _action(request, pk, review.resend_pin_email)

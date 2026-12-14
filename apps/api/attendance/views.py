"""Timeclock API for the employee's phone: what is happening now, scan, breaks, history."""

from datetime import date

from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response

from attendance import offsite, services
from employees import records
from employees import timeclock_auth as auth
from employees.models import Employee
from recruitment.services import bangkok_today
from stations import services as stations

QR_MESSAGES = {
    stations.QR_EXPIRED: "QR หมดอายุ สแกนใหม่อีกครั้ง",
    stations.QR_INVALID: "QR นี้ใช้ลงเวลาไม่ได้ สแกน QR ที่หน้าจอ Station",
    stations.QR_REVOKED: "เครื่อง Station นี้ถูกยกเลิกแล้ว ใช้เครื่องอื่นหรือแจ้งหัวหน้างาน",
}


def employee_view(methods):
    def wrap(view):
        view = permission_classes([auth.IsEmployee])(view)
        view = authentication_classes([auth.EmployeeSessionAuth])(view)
        return api_view(methods)(view)
    return wrap


def _employee(request) -> Employee:
    return records.with_related(Employee.objects.filter(pk=request.user.pk)).get()


@employee_view(["GET"])
def now(request):
    """The home page: status, today's shift, the open entry and break, and hours this week and month.
    `shift` is null on a day off; `can_clock_in_without_shift` is true for permanent staff."""
    return Response(_now(request))


def _now(request) -> dict:
    e = _employee(request)
    services.close_overdue(employee=e)
    entry = services.open_entry(e)
    b = services.open_break(entry) if entry else None
    w = services.shift_now(e, timezone.now())
    return {
        "status": services.state(entry),
        "shift": {"site_name": e.site.name, "start": w.start_text, "end": w.end_text} if w else None,
        "can_clock_in_without_shift": e.type == Employee.Type.PERMANENT,
        "clock_in": {"at": entry.clock_in_at, "site_name": entry.site.name} if entry else None,
        "break": {"started_at": b.start_at} if b else None,
        "totals": services.totals(e, bangkok_today()),
        # Where an offsite request can go: the employee's own site.
        "sites": [{"id": e.site.code, "name": e.site.name}],
    }


class ScanSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=500)


@employee_view(["POST"])
def scan(request):
    """`{token}` read from the station QR. Answers what happened, `kind`: `success` (clock in or
    out), `site_switch`, or `duplicate` (the same scan within a minute). 400 `qr_expired`,
    `qr_invalid`, `station_revoked`, `no_shift`; 403 `not_allowed`."""
    data = ScanSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    station, problem = stations.read_qr(data.validated_data["token"])
    if problem:
        return Response({"code": problem, "detail": QR_MESSAGES[problem]}, status=400)
    return Response(services.scan(request.user, station))


@employee_view(["POST"])
def break_start(request):
    """409 `not_working` or `on_break`."""
    services.phone_break(request.user, start=True)
    return Response(_now(request))


@employee_view(["POST"])
def break_end(request):
    """409 `not_working` or `not_on_break`."""
    services.phone_break(request.user, start=False)
    return Response(_now(request))


@employee_view(["GET"])
def history(request):
    """`?month=YYYY-MM` (this month when left out): `{months, month, days, totals}`."""
    e = _employee(request)
    today = bangkok_today()
    try:
        month = date.fromisoformat(f"{request.query_params.get('month')}-01")
    except ValueError:
        month = today.replace(day=1)
    return Response({
        "months": services.months(e, today),
        "month": month.strftime("%Y-%m"),
        "days": services.history(e, month),
        "totals": services.totals(e, today),
    })


class OffsiteSerializer(serializers.Serializer):
    site = serializers.CharField(max_length=40)
    action = serializers.ChoiceField(choices=["clock_in", "clock_out"])
    reason = serializers.CharField(min_length=offsite.REASON_MIN, max_length=300)
    lat = serializers.FloatField(required=False, allow_null=True, min_value=-90, max_value=90)
    lng = serializers.FloatField(required=False, allow_null=True, min_value=-180, max_value=180)
    accuracy = serializers.IntegerField(required=False, allow_null=True, min_value=0)


@employee_view(["POST"])
def offsite_request(request):
    """`{site, action, reason, lat?, lng?, accuracy?}`: waits for a site manager or HR. Answers
    `{request_no}`. 400 `no_shift`, `wrong_site`; 409 `already_pending`, `already_working`,
    `not_working`; 403 `not_allowed`."""
    body = OffsiteSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    v = body.validated_data
    lat, lng = v.get("lat"), v.get("lng")
    req = offsite.send(
        request.user, site_code=v["site"], action="in" if v["action"] == "clock_in" else "out", reason=v["reason"],
        lat=lat if lng is not None else None, lng=lng if lat is not None else None, accuracy=v.get("accuracy"),
    )
    return Response({"request_no": req.number}, status=201)

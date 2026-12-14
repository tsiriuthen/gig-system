"""Timeclock API for the site's computer: code and PIN for people without a phone, and the live
feed under the QR. Uses the station cookie (stations/device.py), so it is mounted under
/api/timeclock/station/."""

import re
from datetime import timedelta

from django.core import signing
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from accounts.authentication import CsrfOnly
from attendance import services
from attendance.models import ClockEvent
from employees import timeclock_auth as auth
from employees.models import Employee
from stations.device import _device

# After the right PIN, the buttons work this long (the screen clears itself after 30 seconds).
TICKET_SECONDS = 120
_TICKET_SALT = "attendance.keypad"
FEED_SIZE = 20
FEED_HOURS = 12

MESSAGES = {
    "code_not_found": "ไม่พบรหัสพนักงานนี้ ตรวจสอบรหัสแล้วลองอีกครั้ง",
    "wrong_pin": "PIN ไม่ถูกต้อง",
    "locked": "ใส่ PIN ผิดหลายครั้ง บัญชีถูกล็อกชั่วคราว",
    "ticket_expired": "หมดเวลา พิมพ์รหัสพนักงานใหม่อีกครั้ง",
}


def error(code, http_status, **extra):
    return Response({"code": code, "detail": MESSAGES[code], **extra}, status=http_status)


def station_view(methods):
    def wrap(view):
        view = permission_classes([AllowAny])(view)
        view = authentication_classes([CsrfOnly] if "POST" in methods else [])(view)
        return api_view(methods)(view)
    return wrap


def find(code: str) -> Employee | None:
    """"0142" and "EMP-0142" are the same. People let go are not found."""
    digits = re.sub(r"\D", "", code)
    if not digits:
        return None
    e = Employee.objects.filter(code=f"EMP-{digits.zfill(4)}").first()
    return None if e is None or e.hold == "terminated" else e


def person(e: Employee) -> dict:
    return {"name": e.name, "code": e.code}


class CodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=20)


@station_view(["POST"])
def lookup(request):
    """`{code}`: who it is, before the PIN. 404 `code_not_found`."""
    station, problem = _device(request)
    if problem:
        return problem
    data = CodeSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    e = find(data.validated_data["code"])
    if e is None:
        return error("code_not_found", status.HTTP_404_NOT_FOUND)
    return Response(person(e))


class PinSerializer(CodeSerializer):
    pin = serializers.RegexField(r"^\d{6}$")


@station_view(["POST"])
def pin(request):
    """`{code, pin}`: the same PIN and lockout as the phone. Answers the person, their `status`
    (off_duty, on_duty, on_break) and a `ticket` for the button they press next.
    400 `wrong_pin` with `attempts_left`; 423 `locked` with `minutes_left`."""
    station, problem = _device(request)
    if problem:
        return problem
    data = PinSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    e = find(data.validated_data["code"])
    if e is None:
        return error("code_not_found", status.HTTP_404_NOT_FOUND)
    if auth.is_locked(e):
        return error("locked", status.HTTP_423_LOCKED, minutes_left=auth.minutes_left(e.locked_until))
    if not auth.check_pin(e, data.validated_data["pin"]):
        left = auth.record_failure(e) if e.pin_hash else auth.lockout.MAX_FAILED_LOGINS
        if left is None:
            return error("locked", status.HTTP_423_LOCKED, minutes_left=auth.lockout.LOCK_MINUTES)
        return error("wrong_pin", status.HTTP_400_BAD_REQUEST, attempts_left=left)
    auth.clear_failures(e)
    services.close_overdue(employee=e)
    ticket = signing.dumps({"e": e.pk, "s": station.pk}, salt=_TICKET_SALT)
    return Response({**person(e), "status": services.state(services.open_entry(e)), "ticket": ticket})


class ActionSerializer(serializers.Serializer):
    ticket = serializers.CharField(max_length=500)
    action = serializers.ChoiceField(choices=ClockEvent.Action.choices)


@station_view(["POST"])
def action(request):
    """`{ticket, action}`: clock_in, clock_out, break_start or break_end. Answers `{action, at, late}`.
    400 `ticket_expired` or `no_shift`; 403 `not_allowed`; 409 when the status changed meanwhile."""
    station, problem = _device(request)
    if problem:
        return problem
    data = ActionSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    try:
        t = signing.loads(data.validated_data["ticket"], salt=_TICKET_SALT, max_age=TICKET_SECONDS)
    except signing.BadSignature:
        return error("ticket_expired", status.HTTP_400_BAD_REQUEST)
    e = Employee.objects.filter(pk=t.get("e")).first()
    if e is None or t.get("s") != station.pk:
        return error("ticket_expired", status.HTTP_400_BAD_REQUEST)
    return Response(services.station_action(e, station, data.validated_data["action"]))


@station_view(["GET"])
def feed(request):
    """Clock-ins, clock-outs and breaks at this site in the last 12 hours, newest first. The page
    asks every few seconds."""
    station, problem = _device(request)
    if problem:
        return problem
    since = timezone.now() - timedelta(hours=FEED_HOURS)
    events = (
        ClockEvent.objects.select_related("employee")
        .filter(site_id=station.site_id, at__gte=since)[:FEED_SIZE]
    )
    return Response({"events": [
        {"id": x.pk, "name": x.employee.name, "action": x.action, "at": x.at, "via": x.via, "late": x.late}
        for x in events
    ]})

from rest_framework import serializers, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from accounts.authentication import CsrfOnly
from employees import timeclock_auth as auth
from employees.services import masked_phone

MESSAGES = {
    "invalid_credentials": "เบอร์โทรหรือ PIN ไม่ถูกต้อง",
    "locked": "บัญชีถูกล็อกชั่วคราว",
    auth.EXPIRED: "ลิงก์นี้หมดอายุแล้ว ติดต่อ HR เพื่อขอลิงก์ใหม่",
    auth.USED: "ลิงก์นี้ถูกใช้ไปแล้ว ถ้าตั้ง PIN แล้วให้เข้าสู่ระบบได้เลย",
    auth.INVALID: "ลิงก์นี้ใช้ไม่ได้ ติดต่อ HR เพื่อขอลิงก์ใหม่",
}


def error(code: str, http_status: int, **extra) -> Response:
    return Response({"code": code, "detail": MESSAGES[code], **extra}, status=http_status)


def me_data(employee) -> dict:
    return {
        "code": employee.code,
        "name": employee.name,
        "nickname": employee.nickname,
        "phone": employee.phone,
        "site": {"id": employee.site.code, "name": employee.site.name},
        "position": {"id": employee.position.code, "name": employee.position.name},
    }


class LoginThrottle(AnonRateThrottle):
    """Per IP address, on top of the per-phone lockout: slows guessing across many phones."""

    scope = "timeclock_login"


def public(view):
    """No sign-in needed, CSRF still checked (accounts.authentication.CsrfOnly)."""
    return permission_classes([AllowAny])(authentication_classes([CsrfOnly])(view))


def link_error(code: str) -> Response:
    return error(code, status.HTTP_410_GONE)


@api_view(["GET"])
@public
def activate_check(request):
    """Whose link this is, so they know it is theirs: `{name, masked_phone}`. 410 `{code}`
    when it cannot be used: `expired`, `used` or `invalid` (unknown, or replaced by a newer link)."""
    row, problem = auth.link_state(request.query_params.get("token", ""))
    if problem:
        return link_error(problem)
    return Response({"name": row.employee.name, "masked_phone": masked_phone(row.employee.phone)})


class ActivateSerializer(serializers.Serializer):
    token = serializers.CharField()
    pin = serializers.CharField(trim_whitespace=False)
    remember = serializers.BooleanField(default=True)


@api_view(["POST"])
@public
def activate(request):
    """Set the PIN from the link and sign in on this device. 400 `{pin}` when too easy."""
    data = ActivateSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    row, problem = auth.link_state(data.validated_data["token"])
    if problem:
        return link_error(problem)
    if message := auth.pin_problem(data.validated_data["pin"]):
        return Response({"pin": [message]}, status=status.HTTP_400_BAD_REQUEST)
    try:
        employee = auth.set_pin(row, data.validated_data["pin"])
    except ValueError:
        return link_error(auth.USED)  # someone used the same link a moment earlier
    response = Response(me_data(employee))
    auth.start_session(response, employee, data.validated_data["remember"])
    return response


class LoginSerializer(serializers.Serializer):
    phone = serializers.RegexField(r"^0\d{9}$", error_messages={"invalid": "เบอร์โทรต้องเป็นตัวเลข 10 หลัก"})
    pin = serializers.RegexField(r"^\d{6}$", error_messages={"invalid": "PIN ต้องเป็นตัวเลข 6 หลัก"})
    remember = serializers.BooleanField(default=True)


@api_view(["POST"])
@public
@throttle_classes([LoginThrottle])
def login(request):
    """Phone + PIN. 400 `invalid_credentials` (`attempts_left` once 3 or fewer remain), the same
    whether or not the phone belongs to an employee; 423 `locked` with `minutes_left`."""
    data = LoginSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    employee = auth.find_employee(data.validated_data["phone"])
    pin = data.validated_data["pin"]

    if employee and auth.is_locked(employee):
        auth.check_pin(None, pin)
        return error("locked", status.HTTP_423_LOCKED, minutes_left=auth.minutes_left(employee.locked_until))
    if not auth.check_pin(employee, pin):
        left = None
        if employee and employee.pin_hash:
            left = auth.record_failure(employee)
            if left is None:
                return error("locked", status.HTTP_423_LOCKED, minutes_left=auth.lockout.LOCK_MINUTES)
        return error(
            "invalid_credentials", status.HTTP_400_BAD_REQUEST,
            attempts_left=left if left is not None and left <= auth.lockout.WARN_WHEN_LEFT else None,
        )
    auth.clear_failures(employee)
    response = Response(me_data(employee))
    auth.start_session(response, employee, data.validated_data["remember"])
    return response


@api_view(["POST"])
@public
def logout(request):
    """Ends this device's sign-in. Works with an expired cookie too, and clears it."""
    response = Response(status=status.HTTP_204_NO_CONTENT)
    auth.end_session(request, response)
    return response


@api_view(["GET"])
@authentication_classes([auth.EmployeeSessionAuth])
@permission_classes([auth.IsEmployee])
def me(request):
    """The signed-in employee. 401 when not signed in or the sign-in has ended."""
    return Response(me_data(request.user))

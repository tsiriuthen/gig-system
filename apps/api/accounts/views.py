from django.contrib.auth import login, logout
from django.contrib.auth.hashers import check_password, make_password
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import serializers, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from accounts import services
from accounts.authentication import BackofficeSession, CsrfOnly, IsBackofficeUser
from accounts.models import StaffProfile
from recruitment.models import Site

# Compared against when the email has no account, so a wrong email takes as long as a wrong password.
_NO_ACCOUNT = make_password("no-account")

MESSAGES = {
    "invalid_credentials": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
    "locked": "กรอกรหัสผ่านผิดหลายครั้ง บัญชีถูกล็อกชั่วคราว",
    "disabled": "บัญชีนี้ถูกปิดการใช้งาน ติดต่อแอดมินระบบ",
    "invalid_token": "ลิงก์นี้หมดอายุหรือถูกใช้ไปแล้ว ขอลิงก์ใหม่",
}


class ResetThrottle(AnonRateThrottle):
    scope = "password_reset"


def me_data(profile: StaffProfile) -> dict:
    sites = profile.sites.all() if profile.role == StaffProfile.Role.MANAGER else Site.objects.all()
    return {
        "code": profile.code,
        "name": profile.name,
        "email": profile.user.email,
        "role": profile.role,
        "sites": [{"id": s.code, "name": s.name} for s in sites.order_by("id")],
    }


def error(code: str, http_status: int, **extra) -> Response:
    return Response({"code": code, "detail": MESSAGES[code], **extra}, status=http_status)


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf(request):
    """Sets the csrftoken cookie and returns the same token: send it back as X-CSRFToken."""
    return Response({"csrf_token": get_token(request)})


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(error_messages={"required": "กรอกอีเมล", "blank": "กรอกอีเมล", "invalid": "รูปแบบอีเมลไม่ถูกต้อง"})
    password = serializers.CharField(trim_whitespace=False, error_messages={"required": "กรอกรหัสผ่าน", "blank": "กรอกรหัสผ่าน"})


@api_view(["POST"])
@authentication_classes([CsrfOnly])
@permission_classes([AllowAny])
def login_view(request):
    """Sign in with email and password.

    200 with the signed-in user. 400 `invalid_credentials` (with `attempts_left` once 3 or
    fewer remain), 423 `locked` with `minutes_left`, 403 `disabled`.
    """
    data = LoginSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    user = services.find_user(data.validated_data["email"])
    password = data.validated_data["password"]

    if user is None:
        check_password(password, _NO_ACCOUNT)
        return error("invalid_credentials", status.HTTP_400_BAD_REQUEST, attempts_left=None)

    profile = user.staff
    if services.is_locked(profile):
        return error("locked", status.HTTP_423_LOCKED, minutes_left=services.minutes_left(profile.locked_until))
    if not user.check_password(password):
        left = services.record_failure(profile)
        if left is None:
            return error("locked", status.HTTP_423_LOCKED, minutes_left=services.LOCK_MINUTES)
        return error(
            "invalid_credentials",
            status.HTTP_400_BAD_REQUEST,
            attempts_left=left if left <= services.WARN_WHEN_LEFT else None,
        )
    if not user.is_active:
        return error("disabled", status.HTTP_403_FORBIDDEN)

    services.clear_failures(profile)
    login(request, user)
    return Response(me_data(profile))


@api_view(["POST"])
@authentication_classes([BackofficeSession])
@permission_classes([AllowAny])
def logout_view(request):
    logout(request)
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["GET"])
@authentication_classes([BackofficeSession])
@permission_classes([IsBackofficeUser])
def me(request):
    """The signed-in user, with the sites they work with. 401 when the session has expired."""
    return Response(me_data(request.user.staff))


@api_view(["POST"])
@authentication_classes([CsrfOnly])
@permission_classes([AllowAny])
@throttle_classes([ResetThrottle])
def password_reset(request):
    """Email a link to set a new password. Always 202, so it never tells whether an account exists."""
    email = serializers.EmailField().run_validation(request.data.get("email", ""))
    user = services.find_user(email)
    if user is not None and user.is_active:
        services.send_reset_email(user)
    return Response(status=status.HTTP_202_ACCEPTED)


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def password_reset_check(request):
    """Whether a reset link still works, so the page can say so before the user types. 200 or 410."""
    if services.user_for_reset_token(request.query_params.get("token", "")) is None:
        return error("invalid_token", status.HTTP_410_GONE)
    return Response({"ok": True})


@api_view(["POST"])
@authentication_classes([CsrfOnly])
@permission_classes([AllowAny])
def password_reset_confirm(request):
    """Set a new password from a reset link. 410 when the link is expired or used; 400 with
    `password` problems when it is too weak. Signs out every other session of the account."""
    user = services.user_for_reset_token(str(request.data.get("token", "")))
    if user is None:
        return error("invalid_token", status.HTTP_410_GONE)
    password = str(request.data.get("password", ""))
    problems = services.password_problems(password)
    if problems:
        return Response({"password": problems}, status=status.HTTP_400_BAD_REQUEST)
    user.set_password(password)
    user.save(update_fields=["password"])
    services.clear_failures(user.staff)
    return Response({"ok": True})

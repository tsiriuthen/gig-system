"""Timeclock API for the site's computer: set it up with a code, then show the QR (timeclock/auth.md)."""

from django.conf import settings
from rest_framework import serializers, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from accounts.authentication import CsrfOnly
from stations import services

COOKIE = "timeclock_station"
COOKIE_PATH = "/api/timeclock/station/"
# Until HR revokes it. Browsers keep a cookie for at most about 400 days, so each QR request renews it.
COOKIE_DAYS = 400

MESSAGES = {
    services.INVALID: "รหัสไม่ถูกต้อง ตรวจรหัสจาก HR แล้วลองใหม่",
    services.EXPIRED: "รหัสหมดอายุแล้ว ขอรหัสใหม่จาก HR",
    "not_registered": "เครื่องนี้ยังไม่ได้ลงทะเบียน",
    "revoked": "เครื่องนี้ถูกยกเลิกแล้ว ลงทะเบียนใหม่ด้วยรหัสจาก HR",
}


def error(code, http_status) -> Response:
    return Response({"code": code, "detail": MESSAGES[code]}, status=http_status)


def station_data(s) -> dict:
    return {"site": {"id": s.site.code, "name": s.site.name}, "name": s.name}


def keep_cookie(response, token: str) -> None:
    response.set_cookie(
        COOKIE, token, max_age=COOKIE_DAYS * 24 * 60 * 60,
        path=COOKIE_PATH, httponly=True, samesite="Lax", secure=not settings.DEBUG,
    )


class RegisterThrottle(AnonRateThrottle):
    scope = "station_register"


class CodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=20)


@api_view(["POST"])
@authentication_classes([CsrfOnly])
@permission_classes([AllowAny])
@throttle_classes([RegisterThrottle])
def register(request):
    """`{code}` from backoffice, XXXX-XXXX (dash and case do not matter). Sets this browser as the
    station. 400 `invalid` (wrong, used, or replaced by a newer code) or `expired`."""
    data = CodeSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    station, token, problem = services.register(data.validated_data["code"])
    if problem:
        return error(problem, status.HTTP_400_BAD_REQUEST)
    response = Response(station_data(station), status=status.HTTP_201_CREATED)
    keep_cookie(response, token)
    return response


def _device(request):
    """The station, or an error Response: 401 `not_registered`, 410 `revoked`."""
    s = services.device(request.COOKIES.get(COOKIE))
    if s is None:
        return None, error("not_registered", status.HTTP_401_UNAUTHORIZED)
    if s.revoked_at:
        return None, error("revoked", status.HTTP_410_GONE)
    return s, None


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def me(request):
    """Which site this computer belongs to. /station opens the QR when this answers 200."""
    s, problem = _device(request)
    if problem:
        return problem
    services.seen(s)
    return Response(station_data(s))


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def qr(request):
    """A fresh QR token, good for 30 seconds. The page asks every 30 seconds, which is also its
    signal to backoffice (offline after 5 minutes without one)."""
    s, problem = _device(request)
    if problem:
        return problem
    services.seen(s)
    response = Response({"token": services.qr_token(s), "expires_in": services.QR_SECONDS})
    keep_cookie(response, request.COOKIES[COOKIE])
    return response

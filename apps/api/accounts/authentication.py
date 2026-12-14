from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import BasePermission


class BackofficeSession(SessionAuthentication):
    """Session sign-in that answers 401 (not 403) when nobody is signed in, so the backoffice
    can tell "session expired, sign in again" apart from "not allowed"."""

    def authenticate_header(self, request):
        return "Session"


class IsBackofficeUser(BasePermission):
    """Signed in, account switched on, and has a backoffice role."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and hasattr(user, "staff"))


def staff(request):
    return request.user.staff


class CsrfOnly(SessionAuthentication):
    """For the sign-in forms: nobody is signed in yet, but the CSRF token is still checked.

    DRF checks CSRF only for signed-in users, and api_view marks its views csrf_exempt, so
    without this a login or reset form could be posted from another site.
    """

    def authenticate(self, request):
        self.enforce_csrf(request)
        return None

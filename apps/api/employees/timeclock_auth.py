"""Timeclock sign-in for employees: set a PIN from the emailed link, then phone + PIN.

See docs/requirements/timeclock/auth.md. Employees are not Django users: a sign-in is an
EmployeeSession whose token sits in its own HttpOnly cookie.
"""

import re
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.utils import timezone
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import BasePermission

from accounts import services as lockout
from employees.models import Employee, EmployeeSession, PinSetupToken
from employees.services import hash_token

COOKIE = "timeclock_session"
COOKIE_PATH = "/api/timeclock/"
REMEMBER_DAYS = 30
# Not remembered: the cookie ends with the browser, and the server ends it after a day anyway.
SESSION_HOURS = 24
PIN_LENGTH = 6

# Compared against when the phone has no PIN, so a wrong phone takes as long as a wrong PIN.
_NO_PIN = make_password("no-pin")


def is_weak_pin(pin: str) -> bool:
    """All the same digit, or a straight run up or down (111111, 123456, 654321)."""
    if len(set(pin)) == 1:
        return True
    steps = {int(b) - int(a) for a, b in zip(pin, pin[1:])}
    return steps in ({1}, {-1})


def pin_problem(pin: str) -> str | None:
    if not re.fullmatch(rf"\d{{{PIN_LENGTH}}}", pin):
        return f"PIN ต้องเป็นตัวเลข {PIN_LENGTH} หลัก"
    if is_weak_pin(pin):
        return "PIN ง่ายเกินไป ห้ามใช้ตัวเลขซ้ำกันทั้งหมดหรือเรียงกัน"
    return None


# --- PIN setup links ---------------------------------------------------------------------

INVALID, EXPIRED, USED = "invalid", "expired", "used"


def link_state(token: str) -> tuple[PinSetupToken | None, str | None]:
    """The link and None when it can be used, or None/the link and why it cannot."""
    row = PinSetupToken.objects.select_related("employee").filter(token_hash=hash_token(token)).first() if token else None
    if row is None or row.revoked_at:
        # Unknown, or replaced by a newer link: either way, this one never works again.
        return row, INVALID
    if row.used_at:
        return row, USED
    if row.expires_at <= timezone.now():
        return row, EXPIRED
    return row, None


@transaction.atomic
def set_pin(row: PinSetupToken, pin: str) -> Employee:
    """Set the PIN, use up the link, and sign out every device signed in with an old PIN."""
    row = PinSetupToken.objects.select_for_update().select_related("employee").get(pk=row.pk)
    if row.used_at or row.revoked_at:
        raise ValueError(USED)
    now = timezone.now()
    employee = row.employee
    employee.pin_hash = make_password(pin)
    employee.pin_set_at = now
    employee.failed_logins = 0
    employee.locked_until = None
    employee.save(update_fields=["pin_hash", "pin_set_at", "failed_logins", "locked_until"])
    row.used_at = now
    row.save(update_fields=["used_at"])
    employee.sessions.all().delete()
    return employee


# --- Phone + PIN -------------------------------------------------------------------------

def find_employee(phone: str) -> Employee | None:
    return Employee.objects.select_related("site", "position").filter(phone=phone).first()


def check_pin(employee: Employee | None, pin: str) -> bool:
    if employee is None or not employee.pin_hash:
        check_password(pin, _NO_PIN)
        return False
    return check_password(pin, employee.pin_hash)


# The same lockout as backoffice sign-in: 5 wrong in a row locks for 15 minutes.
is_locked = lockout.is_locked
record_failure = lockout.record_failure
clear_failures = lockout.clear_failures
minutes_left = lockout.minutes_left


# --- Sessions ----------------------------------------------------------------------------

def start_session(response, employee: Employee, remember: bool) -> None:
    token = secrets.token_urlsafe(32)
    life = timedelta(days=REMEMBER_DAYS) if remember else timedelta(hours=SESSION_HOURS)
    EmployeeSession.objects.create(
        employee=employee, token_hash=hash_token(token), remember=remember, expires_at=timezone.now() + life
    )
    response.set_cookie(
        COOKIE, token,
        max_age=int(life.total_seconds()) if remember else None,
        path=COOKIE_PATH, httponly=True, samesite="Lax", secure=not settings.DEBUG,
    )


def end_session(request, response) -> None:
    token = request.COOKIES.get(COOKIE)
    if token:
        EmployeeSession.objects.filter(token_hash=hash_token(token)).delete()
    response.delete_cookie(COOKIE, path=COOKIE_PATH, samesite="Lax")


class EmployeeSessionAuth(SessionAuthentication):
    """Reads the timeclock cookie. Cookie sign-in, so CSRF is checked like Django sessions."""

    def authenticate(self, request):
        token = request._request.COOKIES.get(COOKIE)
        if not token:
            return None
        session = (
            EmployeeSession.objects.select_related("employee__site", "employee__position")
            .filter(token_hash=hash_token(token), expires_at__gt=timezone.now())
            .first()
        )
        if session is None:
            raise AuthenticationFailed("หมดเวลาการใช้งาน เข้าสู่ระบบอีกครั้ง")
        self.enforce_csrf(request)
        return session.employee, session

    def authenticate_header(self, request):
        return "Session"


class IsEmployee(BasePermission):
    def has_permission(self, request, view):
        return isinstance(request.user, Employee)

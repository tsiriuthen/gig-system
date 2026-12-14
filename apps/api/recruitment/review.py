"""How an application moves through the backoffice (docs/requirements/backoffice/applicants.md).

    reviewing --send--> awaiting_approval --approve--> hired
      ^   |                 |   |
      |   +--reject--> rejected |
      +----return / recall------+
"""

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException

from accounts.models import StaffProfile
from employees.models import Employee, HourlyRate
from employees.services import issue_pin_link, next_employee_code, send_pin_email
from recruitment.models import Application, ApplicationEvent
from recruitment.services import bangkok_today

Status = Application.Status
Kind = ApplicationEvent.Kind
Role = StaffProfile.Role

STATUS_CHANGED = "status_changed"
FORBIDDEN = "forbidden"
NO_RATE = "no_rate"
ALREADY_EMPLOYEE = "already_employee"
PIN_ALREADY_SET = "pin_already_set"

MESSAGES = {
    STATUS_CHANGED: "ใบสมัครนี้ถูกเปลี่ยนสถานะไปแล้ว โหลดใหม่เพื่อดูสถานะล่าสุด",
    FORBIDDEN: "คุณไม่มีสิทธิ์ทำรายการนี้",
    NO_RATE: "สาขาและตำแหน่งนี้ยังไม่ได้ตั้งค่าแรง ติดต่อแอดมินระบบ",
    ALREADY_EMPLOYEE: "เบอร์โทรนี้เป็นพนักงานอยู่แล้ว",
    PIN_ALREADY_SET: "พนักงานตั้ง PIN แล้ว ไม่ต้องส่งลิงก์ใหม่",
}


class ReviewError(APIException):
    """`{code, detail}` like the Recruit API, so the page can pick what to show."""

    def __init__(self, code: str, http_status: int = status.HTTP_409_CONFLICT):
        self.status_code = http_status
        super().__init__({"code": code, "detail": MESSAGES[code]})


def visible(profile: StaffProfile):
    """Applications this user may see. Managers: only ones ever sent to a site they run (R2-Q8)."""
    qs = Application.objects.all()
    if profile.role == Role.MANAGER:
        sent_here = ApplicationEvent.objects.filter(kind=Kind.SENT, site__in=profile.sites.all())
        qs = qs.filter(pk__in=sent_here.values("application"))
    return qs


def waiting_count(profile: StaffProfile) -> int:
    """The number on the menu (C3): HR and admins count applications waiting for HR, managers
    the ones waiting for their approval."""
    if profile.role == Role.MANAGER:
        return visible(profile).filter(
            status=Status.AWAITING_APPROVAL, employment_site__in=profile.sites.all()
        ).count()
    return Application.objects.filter(status=Status.REVIEWING).count()


def can_decide(profile: StaffProfile, app: Application) -> bool:
    """Approve or send back: the site's managers, and admins [proposed]."""
    if profile.role == Role.ADMIN:
        return True
    return profile.role == Role.MANAGER and profile.sites.filter(pk=app.employment_site_id).exists()


def actions(profile: StaffProfile, app: Application) -> list[str]:
    """What this user can do to the application now, so the page shows only those buttons."""
    is_hr = profile.role in (Role.ADMIN, Role.HR)
    if app.status == Status.REVIEWING:
        return ["send", "reject"] if is_hr else []
    if app.status == Status.AWAITING_APPROVAL:
        return (["recall"] if is_hr else []) + (["approve", "return"] if can_decide(profile, app) else [])
    if app.status == Status.HIRED:
        employee = getattr(app, "employee", None)
        if employee and employee.pin_set_at is None and (is_hr or can_decide(profile, app)):
            return ["resend_pin_email"]
    return []


def _locked(pk) -> Application:
    return Application.objects.select_for_update().get(pk=pk)


def _require(profile, app, action, *statuses):
    if app.status not in statuses:
        raise ReviewError(STATUS_CHANGED)
    if action not in actions(profile, app):
        raise ReviewError(FORBIDDEN, status.HTTP_403_FORBIDDEN)


def _move(app, new_status, *fields):
    app.status = new_status
    app.status_changed_at = timezone.now()
    app.save(update_fields=["status", "status_changed_at", *fields])


def _log(app, kind, actor, text, site=None):
    ApplicationEvent.objects.create(application=app, kind=kind, actor=actor, text=text, site=site)


@transaction.atomic
def send(profile, pk, *, site, start, end, position, note="") -> Application:
    """HR picks the site and employment, and passes it to that site's managers (B1)."""
    app = _locked(pk)
    _require(profile, app, "send", Status.REVIEWING)
    app.employment_site, app.employment_start, app.employment_end = site, start, end
    app.employment_position, app.employment_note = position, note
    app.returned_reason, app.returned_by, app.returned_at = "", None, None
    _move(app, Status.AWAITING_APPROVAL, "employment_site", "employment_start", "employment_end",
          "employment_position", "employment_note", "returned_reason", "returned_by", "returned_at")
    _log(app, Kind.SENT, profile, f"ส่งต่อให้{site.name}", site)
    return app


@transaction.atomic
def recall(profile, pk) -> Application:
    """HR takes it back to change the employment [proposed]. The employment is kept."""
    app = _locked(pk)
    _require(profile, app, "recall", Status.AWAITING_APPROVAL)
    _move(app, Status.REVIEWING)
    _log(app, Kind.RECALLED, profile, f"ดึงกลับจาก{app.employment_site.name}มาแก้ไข", app.employment_site)
    return app


@transaction.atomic
def send_back(profile, pk, reason: str) -> Application:
    """The manager does not approve: back to HR with the reason (R4-Q1)."""
    app = _locked(pk)
    _require(profile, app, "return", Status.AWAITING_APPROVAL)
    app.returned_reason, app.returned_by, app.returned_at = reason, profile, timezone.now()
    _move(app, Status.REVIEWING, "returned_reason", "returned_by", "returned_at")
    _log(app, Kind.RETURNED, profile, f"ไม่อนุมัติ: {reason}", app.employment_site)
    return app


@transaction.atomic
def reject(profile, pk, reason: str) -> Application:
    """HR closes the application (R4-Q2)."""
    app = _locked(pk)
    _require(profile, app, "reject", Status.REVIEWING)
    app.reject_reason = reason
    _move(app, Status.REJECTED, "reject_reason")
    _log(app, Kind.REJECTED, profile, f"ไม่รับ: {reason}")
    return app


def approve(profile, pk) -> tuple[Application, bool]:
    """The manager approves: hired, a new employee at the rate in effect today (R3-Q3), and an
    email with the link to set a PIN (B3, R3-Q1). Returns whether the email went out; when it
    did not the hire still stands and the page offers to send again [proposed]."""
    with transaction.atomic():
        app = _locked(pk)
        _require(profile, app, "approve", Status.AWAITING_APPROVAL)
        site, position = app.employment_site, app.employment_position
        rate = HourlyRate.on(site, position, bangkok_today())
        if rate is None:
            raise ReviewError(NO_RATE)
        if Employee.objects.filter(phone=app.phone).exists():
            raise ReviewError(ALREADY_EMPLOYEE)
        employee = Employee.objects.create(
            code=next_employee_code(), application=app,
            first_name=app.first_name, last_name=app.last_name, nickname=app.nickname,
            phone=app.phone, email=app.email, site=site, position=position,
            start_date=app.employment_start, end_date=app.employment_end, hourly_rate=rate.rate,
        )
        _move(app, Status.HIRED)
        _log(app, Kind.APPROVED, profile,
             f"อนุมัติ รับเข้าทำงานที่{site.name} ตำแหน่ง{position.name} รหัสพนักงาน {employee.code} "
             f"ค่าแรง {rate.rate:,.2f} บาท/ชั่วโมง", site)
        row, token = issue_pin_link(employee)
    return app, _email_pin(app, employee, row, token)


def resend_pin_email(profile, pk) -> tuple[Application, bool]:
    """A new PIN link for a hire whose email did not go out or got lost. The old link stops working."""
    with transaction.atomic():
        app = _locked(pk)
        _require(profile, app, "resend_pin_email", Status.HIRED)
        row, token = issue_pin_link(app.employee)
    return app, _email_pin(app, app.employee, row, token)


def _email_pin(app, employee, row, token) -> bool:
    sent = send_pin_email(employee, row, token)
    text = f"ส่งอีเมลลิงก์ตั้ง PIN ไปที่ {employee.email}" if sent else f"ส่งอีเมลลิงก์ตั้ง PIN ไปที่ {employee.email} ไม่สำเร็จ"
    _log(app, Kind.PIN_EMAIL, None, text)
    return sent


def search(qs, text: str):
    """Every word must match the name, nickname, phone, email or application number."""
    for word in text.split():
        qs = qs.filter(
            Q(first_name__icontains=word) | Q(last_name__icontains=word) | Q(nickname__icontains=word)
            | Q(phone__icontains=word) | Q(email__icontains=word) | Q(application_no__icontains=word)
        )
    return qs

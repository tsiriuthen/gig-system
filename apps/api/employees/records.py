"""What HR, admins and site managers do to employees (backoffice/employees.md).

Every change runs in a transaction, checks who may do it, and leaves a line in the history.
Dates are Bangkok days (`recruitment.services.bangkok_today`).
"""

from dataclasses import dataclass
from datetime import date, timedelta

from django.db import transaction
from django.db.models import Q
from rest_framework import status as http
from rest_framework.exceptions import APIException

from accounts.models import StaffProfile
from employees.models import DAYS, Employee, EmployeeEvent, HourlyRate, Leave, Shift, Term, TermRequest
from employees.services import issue_pin_link, next_employee_code, send_pin_email
from recruitment.services import bangkok_today

Role = StaffProfile.Role
Kind = TermRequest.Kind

MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]

# Days a year for permanent staff: the Thai labour law minimum (R10-Q6). Master can raise them later.
# The legal minimums (R10-Q6); an admin may give more, never less.
LEAVE_QUOTA = {Leave.Type.SICK: 30, Leave.Type.PERSONAL: 3, Leave.Type.VACATION: 6}

# Status codes, as the pages use them.
UPCOMING, ACTIVE, SUSPENDED, ENDED, TERMINATED = "upcoming", "active", "suspended", "ended", "terminated"


def thai_date(d: date) -> str:
    return f"{d.day} {MONTHS[d.month - 1]} {d.year + 543}"


def date_range(a: date, b: date) -> str:
    return thai_date(a) if a == b else f"{thai_date(a)} – {thai_date(b)}"


MESSAGES = {
    "status_changed": "ข้อมูลพนักงานเปลี่ยนไปแล้ว โหลดใหม่แล้วลองอีกครั้ง",
    "forbidden": "คุณไม่มีสิทธิ์ทำรายการนี้",
    "no_rate": "ยังไม่ได้ตั้งค่าแรงของสาขาและตำแหน่งนี้ ตั้งในเมนู Master ก่อน",
    "position_inactive": "ตำแหน่งนี้ปิดใช้งานแล้ว เลือกตำแหน่งอื่น",
    "phone_taken": "เบอร์นี้เป็นของพนักงานคนอื่นแล้ว",
    "leave_overlap": "มีวันลาในช่วงนี้อยู่แล้ว",
    "leave_outside_term": "ลาได้เฉพาะวันในช่วงจ้าง",
    "leave_no_shift": "ช่วงนี้ไม่มีวันที่มีกะ",
    "leave_over_quota": "เกินโควตาวันลาของปีนี้",
    "pin_already_set": "พนักงานคนนี้ตั้ง PIN แล้ว",
}


class RecordError(APIException):
    """`{code, detail}` like the other backoffice APIs."""

    def __init__(self, code: str, http_status: int = http.HTTP_409_CONFLICT, detail: str | None = None):
        self.status_code = http_status
        super().__init__({"code": code, "detail": detail or MESSAGES[code]})


def _bad(code: str, detail: str | None = None):
    return RecordError(code, http.HTTP_400_BAD_REQUEST, detail)


# --- Reading -----------------------------------------------------------------------------

def current_term(e: Employee) -> Term | None:
    terms = list(e.terms.all())
    return terms[-1] if terms else None


def status_of(e: Employee, today: date | None = None) -> str:
    today = today or bangkok_today()
    if e.hold:
        return e.hold
    if e.type == Employee.Type.PERMANENT:
        return ACTIVE
    t = current_term(e)
    if t is None:
        return ACTIVE
    if today < t.start:
        return UPCOMING
    if today > t.end:
        return ENDED
    return ACTIVE


def shift_on(e: Employee, day: date) -> Shift | None:
    """The shift in effect on `day`: the latest that started by then."""
    found = None
    for s in e.shifts.all():
        if s.effective_from <= day:
            found = s
    return found


def latest_shift(e: Employee) -> Shift | None:
    shifts = list(e.shifts.all())
    return shifts[-1] if shifts else None


def weekday_code(day: date) -> str:
    return DAYS[day.weekday()]


def has_shift_day(e: Employee, day: date) -> bool:
    s = shift_on(e, day)
    return bool(s) and weekday_code(day) in s.days


def in_term(e: Employee, day: date) -> bool:
    return any(t.start <= day <= t.end for t in e.terms.all())


def works_on(e: Employee, day: date) -> bool:
    """Expected at work: a shift day, inside a term (temporary), not suspended or let go."""
    if e.hold and e.hold_at and e.hold_at <= day:
        return False
    if not has_shift_day(e, day):
        return False
    if e.type == Employee.Type.TEMP:
        return in_term(e, day)
    return e.start_date <= day


def leave_on(e: Employee, day: date) -> Leave | None:
    return next((lv for lv in e.leaves.all() if lv.start <= day <= lv.end), None)


def _days(a: date, b: date):
    d = a
    while d <= b:
        yield d
        d += timedelta(days=1)


def leave_days(e: Employee, a: date, b: date, year: int | None = None) -> int:
    """Leave counts only days with a shift (employees.md, [proposed])."""
    return sum(1 for d in _days(a, b) if (year is None or d.year == year) and has_shift_day(e, d))


def leave_used(e: Employee, year: int) -> dict[str, int]:
    used = {t: 0 for t in Leave.Type.values}
    for lv in e.leaves.all():
        used[lv.type] += leave_days(e, lv.start, lv.end, year)
    return used


def leave_quota(e: Employee, today: date) -> dict[str, int] | None:
    """This year's quota; holidays only after a full year (R10-Q8). Temporary staff have none (R10-Q9)."""
    if e.type != Employee.Type.PERMANENT:
        return None
    served = (today.year, today.month, today.day) >= (e.start_date.year + 1, e.start_date.month, e.start_date.day)
    quota = quotas()
    return {**quota, Leave.Type.VACATION: quota[Leave.Type.VACATION] if served else 0}


def quotas() -> dict[str, int]:
    """Days a year set in Master (settings.md); the legal minimums until an admin sets them."""
    from employees.models import LeaveQuota

    q = LeaveQuota.objects.first()
    if q is None:
        return dict(LEAVE_QUOTA)
    return {Leave.Type.SICK: q.sick, Leave.Type.PERSONAL: q.personal, Leave.Type.VACATION: q.vacation}


def pending_request(e: Employee) -> TermRequest | None:
    return next((r for r in e.requests.all() if r.status == TermRequest.Status.PENDING), None)


def last_declined(e: Employee) -> TermRequest | None:
    """The latest request, when the manager turned it down: shown until HR sends another."""
    requests = list(e.requests.all())
    last = requests[-1] if requests else None
    return last if last and last.status == TermRequest.Status.DECLINED else None


def visible(profile: StaffProfile):
    """HR and admins see everyone; a manager sees their sites' staff and requests to hire into
    them (employees.md, [proposed], OQ-9)."""
    qs = Employee.objects.all()
    if profile.role != Role.MANAGER:
        return qs
    sites = profile.sites.all()
    waiting = TermRequest.objects.filter(status=TermRequest.Status.PENDING, site__in=sites).values("employee")
    return qs.filter(Q(site__in=sites) | Q(pk__in=waiting))


def with_related(qs):
    return qs.select_related("site", "position", "application", "hold_by").prefetch_related(
        "terms__site", "terms__position", "terms__approved_by",
        "requests__site", "requests__position", "requests__by", "requests__decided_by",
        "shifts", "leaves__by", "events__by", "pin_tokens",
    )


# --- Who may do what -----------------------------------------------------------------------

def actions(profile: StaffProfile, e: Employee, today: date | None = None) -> list[str]:
    """What this user can do to the employee now, so the page shows only those buttons."""
    today = today or bangkok_today()
    st = status_of(e, today)
    is_hr = profile.role in (Role.ADMIN, Role.HR)
    out = []
    request = pending_request(e)
    if is_hr:
        if st != TERMINATED:
            out.append("editShift")
        if e.type == Employee.Type.TEMP and not request and st in (UPCOMING, ACTIVE):
            out.append("requestExtend")
        if e.type == Employee.Type.TEMP and not request and st == ENDED:
            out.append("requestRehire")
        if request:
            out.append("cancelRequest")
        if st in (UPCOMING, ACTIVE):
            out.append("suspend")
        if st == SUSPENDED:
            out.append("resume")
        if st in (UPCOMING, ACTIVE, SUSPENDED):
            out.append("terminate")
        if not e.pin_hash and st != TERMINATED:
            out.append("resendPin")
    if request and (profile.role == Role.ADMIN or profile.manages(request.site)):
        out += ["approveRequest", "declineRequest"]
    if st != TERMINATED and (is_hr or profile.manages(e.site)):
        out += ["addLeave", "cancelLeave"]
    return out


def _require(profile, e, action):
    if action not in actions(profile, e):
        is_hr = profile.role in (Role.ADMIN, Role.HR)
        allowed_somewhere = is_hr or action in ("approveRequest", "declineRequest", "addLeave", "cancelLeave")
        raise RecordError("status_changed" if allowed_somewhere else "forbidden",
                          http.HTTP_409_CONFLICT if allowed_somewhere else http.HTTP_403_FORBIDDEN)


def _log(e, user, text):
    EmployeeEvent.objects.create(employee=e, by=user, text=text)


def _locked(pk) -> Employee:
    return Employee.objects.select_for_update().get(pk=pk)


def _fresh(e: Employee) -> Employee:
    return with_related(Employee.objects.filter(pk=e.pk)).get()


# --- Changes ---------------------------------------------------------------------------------

@dataclass
class ShiftData:
    days: list[str]
    start: str
    end: str


def check_shift(s: ShiftData):
    if not s.days:
        raise _bad("invalid", "เลือกวันทำงานอย่างน้อย 1 วัน")
    if s.start == s.end:
        raise _bad("invalid", "เวลาเข้าและเวลาออกต้องไม่ตรงกัน")


@transaction.atomic
def edit_shift(profile, pk, shift: ShiftData) -> Employee:
    """Takes effect tomorrow (employees.md, [proposed]): today's clock-ins keep the old hours."""
    e = _locked(pk)
    _require(profile, e, "editShift")
    check_shift(shift)
    tomorrow = bangkok_today() + timedelta(days=1)
    Shift.objects.filter(employee=e, effective_from__gte=tomorrow).delete()
    Shift.objects.create(employee=e, days=shift.days, start=shift.start, end=shift.end, effective_from=tomorrow)
    _log(e, profile.user, "แก้กะงาน มีผลตั้งแต่วันถัดไป")
    return _fresh(e)


def _check_hire(site, position, start: date, end: date):
    if end < start:
        raise _bad("invalid", "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม")
    if not position.is_active:
        raise _bad("position_inactive")
    if HourlyRate.on(site, position, bangkok_today()) is None:
        raise _bad("no_rate")


@transaction.atomic
def request_term(profile, pk, kind, *, site, position, start: date, end: date, note="") -> Employee:
    """HR asks the site's managers to extend the term or hire again (R5-Q2)."""
    e = _locked(pk)
    _require(profile, e, "requestExtend" if kind == Kind.EXTEND else "requestRehire")
    t = current_term(e)
    if kind == Kind.EXTEND:
        # Same site and position, carrying on from the day after the term ends.
        site, position = t.site, t.position
        start = t.end + timedelta(days=1)
        if end < start:
            raise _bad("invalid", "วันสิ้นสุดใหม่ต้องอยู่หลังวันสิ้นสุดเดิม")
    elif start < bangkok_today():
        raise _bad("invalid", "วันเริ่มต้องไม่ก่อนวันนี้")
    _check_hire(site, position, start, end)
    TermRequest.objects.create(
        employee=e, kind=kind, site=site, position=position, start=start, end=end, note=note,
        by=profile.user, at=bangkok_today(),
    )
    text = (f"ขอขยายช่วงจ้างถึง {thai_date(end)}" if kind == Kind.EXTEND
            else f"ขอจ้างซ้ำที่{site.name} {thai_date(start)} – {thai_date(end)}")
    _log(e, profile.user, text)
    return _fresh(e)


def _pending_locked(e) -> TermRequest:
    r = TermRequest.objects.select_for_update().filter(employee=e, status=TermRequest.Status.PENDING).first()
    if r is None:
        raise RecordError("status_changed")
    return r


@transaction.atomic
def cancel_request(profile, pk) -> Employee:
    e = _locked(pk)
    _require(profile, e, "cancelRequest")
    r = _pending_locked(e)
    r.status, r.decided_by, r.decided_at = TermRequest.Status.CANCELLED, profile.user, bangkok_today()
    r.save(update_fields=["status", "decided_by", "decided_at"])
    _log(e, profile.user, f"ยกเลิกคำขอ{r.get_kind_display()}")
    return _fresh(e)


@transaction.atomic
def approve_request(profile, pk) -> Employee:
    """A new term at the rate in effect today (R3-Q3, R16-Q3); the employee moves to its site."""
    e = _locked(pk)
    _require(profile, e, "approveRequest")
    r = _pending_locked(e)
    rate = HourlyRate.on(r.site, r.position, bangkok_today())
    if rate is None:
        raise RecordError("no_rate")
    today = bangkok_today()
    Term.objects.create(
        employee=e, site=r.site, position=r.position, start=r.start, end=r.end, rate=rate.rate,
        approved_by=profile.user, approved_at=today,
    )
    e.site, e.position = r.site, r.position
    e.save(update_fields=["site", "position"])
    r.status, r.decided_by, r.decided_at = TermRequest.Status.APPROVED, profile.user, today
    r.save(update_fields=["status", "decided_by", "decided_at"])
    _log(e, profile.user, f"อนุมัติ{r.get_kind_display()} {thai_date(r.start)} – {thai_date(r.end)} "
                          f"ค่าแรง {rate.rate:,.2f} บาท/ชม.")
    return _fresh(e)


@transaction.atomic
def decline_request(profile, pk, reason: str) -> Employee:
    e = _locked(pk)
    _require(profile, e, "declineRequest")
    r = _pending_locked(e)
    r.status, r.decided_by, r.decided_at, r.reason = TermRequest.Status.DECLINED, profile.user, bangkok_today(), reason
    r.save(update_fields=["status", "decided_by", "decided_at", "reason"])
    _log(e, profile.user, f"ไม่อนุมัติ{r.get_kind_display()}: {reason}")
    return _fresh(e)


@transaction.atomic
def hold(profile, pk, kind: str, reason: str) -> Employee:
    """Suspend or let go. Either closes the timeclock account at once (B4); letting go also drops a
    waiting request and cannot be undone."""
    e = _locked(pk)
    _require(profile, e, "suspend" if kind == Employee.Hold.SUSPENDED else "terminate")
    e.hold, e.hold_reason, e.hold_by, e.hold_at = kind, reason, profile.user, bangkok_today()
    e.save(update_fields=["hold", "hold_reason", "hold_by", "hold_at"])
    e.sessions.all().delete()
    if kind == Employee.Hold.TERMINATED:
        TermRequest.objects.filter(employee=e, status=TermRequest.Status.PENDING).update(
            status=TermRequest.Status.CANCELLED, decided_by=profile.user, decided_at=bangkok_today(),
        )
    _log(e, profile.user, f"{Employee.Hold(kind).label}: {reason}")
    return _fresh(e)


@transaction.atomic
def resume(profile, pk) -> Employee:
    e = _locked(pk)
    _require(profile, e, "resume")
    e.hold, e.hold_reason, e.hold_by, e.hold_at = "", "", None, None
    e.save(update_fields=["hold", "hold_reason", "hold_by", "hold_at"])
    _log(e, profile.user, "เปิดกลับ")
    return _fresh(e)


def resend_pin(profile, pk) -> tuple[Employee, bool]:
    """A new set-PIN link by email for someone who has not set a PIN yet; the old link stops working."""
    with transaction.atomic():
        e = _locked(pk)
        _require(profile, e, "resendPin")
        row, token = issue_pin_link(e)
    sent = send_pin_email(e, row, token)
    _log(e, profile.user, f"ส่งลิงก์ตั้ง PIN ไปที่ {e.email} อีกครั้ง" if sent else f"ส่งลิงก์ตั้ง PIN ไปที่ {e.email} ไม่สำเร็จ")
    return _fresh(e), sent


@transaction.atomic
def add_leave(profile, pk, *, type: str, start: date, end: date, note="") -> Employee:
    e = with_related(Employee.objects.select_for_update().filter(pk=pk)).get()
    _require(profile, e, "addLeave")
    if end < start:
        raise _bad("invalid", "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม")
    if any(lv.start <= end and start <= lv.end for lv in e.leaves.all()):
        raise _bad("leave_overlap")
    if e.type == Employee.Type.TEMP and not all(in_term(e, d) for d in _days(start, end)):
        raise _bad("leave_outside_term")
    if leave_days(e, start, end) == 0:
        raise _bad("leave_no_shift")
    quota = leave_quota(e, bangkok_today())
    if quota is not None:
        for year in {start.year, end.year}:
            if leave_used(e, year)[type] + leave_days(e, start, end, year) > quota[type]:
                raise _bad("leave_over_quota")
    Leave.objects.create(employee=e, type=type, start=start, end=end, note=note, by=profile.user, at=bangkok_today())
    _log(e, profile.user, f"บันทึก{Leave.Type(type).label} {date_range(start, end)}" + (f": {note}" if note else ""))
    return _fresh(e)


@transaction.atomic
def cancel_leave(profile, pk, leave_id) -> Employee:
    e = _locked(pk)
    _require(profile, e, "cancelLeave")
    lv = Leave.objects.filter(employee=e, pk=leave_id).first()
    if lv is None:
        raise RecordError("status_changed")
    lv.delete()
    _log(e, profile.user, f"ยกเลิก{lv.get_type_display()} {date_range(lv.start, lv.end)}")
    return _fresh(e)


def create_permanent(profile, *, first_name, last_name, nickname, phone, email, site, position,
                     shift: ShiftData) -> tuple[Employee, bool]:
    """HR adds permanent staff: no term or wage (R5-Q3). The set-PIN email goes out at once."""
    if profile.role not in (Role.ADMIN, Role.HR):
        raise RecordError("forbidden", http.HTTP_403_FORBIDDEN)
    check_shift(shift)
    if not position.is_active:
        raise _bad("position_inactive")
    with transaction.atomic():
        if Employee.objects.filter(phone=phone).exists():
            raise _bad("phone_taken")
        today = bangkok_today()
        e = Employee.objects.create(
            code=next_employee_code(), type=Employee.Type.PERMANENT, first_name=first_name, last_name=last_name,
            nickname=nickname, phone=phone, email=email, site=site, position=position, start_date=today,
        )
        Shift.objects.create(employee=e, days=shift.days, start=shift.start, end=shift.end, effective_from=today)
        _log(e, profile.user, f"เพิ่มพนักงานประจำที่{site.name} ตำแหน่ง{position.name}")
        row, token = issue_pin_link(e)
    sent = send_pin_email(e, row, token)
    _log(e, None, f"ส่งลิงก์ตั้ง PIN ไปที่ {email}" if sent else f"ส่งลิงก์ตั้ง PIN ไปที่ {email} ไม่สำเร็จ")
    return _fresh(e), sent


# --- From an approved application ------------------------------------------------------------

SLOTS = {"night": ("00:00", "06:00"), "morning": ("06:00", "12:00"), "afternoon": ("12:00", "18:00"), "evening": ("18:00", "24:00")}


def first_shift(app) -> ShiftData:
    """The days and times the applicant picked (R5-Q1). Several slots in a row run from the first's
    start to the last's end."""
    picked = [t for t in ["night", "morning", "afternoon", "evening"] if t in (app.time_slots or [])]
    days = [d for d in DAYS if d in (app.days or [])] or DAYS[:5]
    if not picked:
        return ShiftData(days, "09:00", "17:00")
    return ShiftData(days, SLOTS[picked[0]][0], SLOTS[picked[-1]][1])


def hire_from_application(app, rate, approver_user) -> Employee:
    """Called inside the approval's transaction."""
    e = Employee.objects.create(
        code=next_employee_code(), type=Employee.Type.TEMP, application=app,
        first_name=app.first_name, last_name=app.last_name, nickname=app.nickname,
        phone=app.phone, email=app.email, site=app.employment_site, position=app.employment_position,
        start_date=app.employment_start,
    )
    Term.objects.create(
        employee=e, site=app.employment_site, position=app.employment_position,
        start=app.employment_start, end=app.employment_end, rate=rate.rate,
        approved_by=approver_user, approved_at=bangkok_today(),
    )
    s = first_shift(app)
    Shift.objects.create(employee=e, days=s.days, start=s.start, end=s.end, effective_from=app.employment_start)
    _log(e, approver_user, f"รับเข้าทำงานจากใบสมัคร {app.application_no} ที่{app.employment_site.name} "
                           f"ตำแหน่ง{app.employment_position.name} ค่าแรง {rate.rate:,.2f} บาท/ชม.")
    return e


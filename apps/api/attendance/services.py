"""Clocking in and out, breaks, and what counts as hours (timeclock/clock-in-out.md).

Every change locks the employee's row, so two scans at once cannot both clock in.
Times are stored in UTC; days and shift times are Bangkok's.
"""

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import status as http
from rest_framework.exceptions import APIException

from attendance.models import Break, ClockEvent, TimeEntry
from employees import records
from employees.models import Employee
from recruitment.services import BANGKOK

Status = TimeEntry.Status
Method = TimeEntry.Method
Flag = TimeEntry.Flag
Action = ClockEvent.Action
Via = ClockEvent.Via

# Open this long after the shift ends, the system closes the entry for a manager to fix.
CLOSE_AFTER = timedelta(hours=4)
# With no shift to go by (a permanent employee's day off).
CLOSE_WITHOUT_SHIFT = timedelta(hours=16)
# The same scan again this soon shows what was recorded instead of switching back.
DOUBLE_SCAN = timedelta(minutes=1)

COUNTED = (Status.NORMAL, Status.EDITED)
RUNNING = (Status.OPEN, Status.PENDING)

MESSAGES = {
    "no_shift": "วันนี้ไม่มีกะของคุณ ถ้าคิดว่าไม่ถูกต้อง แจ้งหัวหน้างาน",
    "not_allowed": "บัญชีนี้ลงเวลาไม่ได้ ติดต่อ HR",
    "not_working": "ยังไม่ได้เข้างาน",
    "already_working": "เข้างานอยู่แล้ว",
    "on_break": "พักเบรกอยู่ กลับจากเบรกก่อน",
    "not_on_break": "ไม่ได้พักเบรกอยู่",
    "already_pending": "มีคำขอเข้างานนอกสถานที่รออนุมัติอยู่แล้ว",
    "wrong_site": "เลือกได้เฉพาะสาขาที่คุณสังกัด",
}


class ClockError(APIException):
    status_code = http.HTTP_409_CONFLICT

    def __init__(self, code: str, http_status: int = http.HTTP_409_CONFLICT):
        self.status_code = http_status
        super().__init__({"code": code, "detail": MESSAGES[code]})


def local(at: datetime) -> datetime:
    return at.astimezone(BANGKOK)


def hhmm(at: datetime) -> str:
    return local(at).strftime("%H:%M")


# --- Shifts ------------------------------------------------------------------------------

@dataclass
class Window:
    day: date
    start_text: str
    end_text: str
    start: datetime
    end: datetime


def _at(day: date, text: str) -> datetime:
    """"24:00" is midnight at the end of the day."""
    h, m = int(text[:2]), int(text[3:5])
    extra = timedelta(days=1) if h == 24 else timedelta()
    return datetime.combine(day, time(h % 24, m), tzinfo=BANGKOK) + extra


def window(e: Employee, day: date) -> Window | None:
    """The shift on a day the employee works; it ends the next day when it ends before it starts."""
    if not records.works_on(e, day):
        return None
    s = records.shift_on(e, day)
    start, end = _at(day, s.start), _at(day, s.end)
    if end <= start:
        end += timedelta(days=1)
    return Window(day, s.start, s.end, start, end)


def shift_now(e: Employee, now: datetime) -> Window | None:
    """Last night's shift while it is still running, else today's."""
    today = local(now).date()
    last_night = window(e, today - timedelta(days=1))
    if last_night and now < last_night.end:
        return last_night
    return window(e, today)


# --- Reading -----------------------------------------------------------------------------

def close_overdue(now: datetime | None = None, **only) -> int:
    """Entries still open 4 hours after the shift ended: the system closes them without a
    clock-out time, and a manager fixes it in backoffice. Run on every read, and by cron."""
    now = now or timezone.now()
    return TimeEntry.objects.filter(
        clock_out_at__isnull=True, status__in=RUNNING, close_by__lt=now, **only
    ).update(status=Status.AUTO_CLOSED)


def open_entry(e: Employee) -> TimeEntry | None:
    return (
        TimeEntry.objects.select_related("site").prefetch_related("breaks")
        .filter(employee=e, clock_out_at__isnull=True, status__in=RUNNING).first()
    )


def open_break(entry: TimeEntry) -> Break | None:
    return next((b for b in entry.breaks.all() if b.end_at is None), None)


def state(entry: TimeEntry | None) -> str:
    if entry is None:
        return "off_duty"
    return "on_break" if open_break(entry) else "on_duty"


def break_minutes(entry: TimeEntry, now: datetime | None = None) -> int:
    end = entry.clock_out_at or now or timezone.now()
    total = timedelta()
    for b in entry.breaks.all():
        total += min(b.end_at or end, end) - b.start_at
    return int(total.total_seconds() // 60)


def worked_minutes(entry: TimeEntry, now: datetime | None = None) -> int:
    """Clock-out minus clock-in minus breaks, as worked (R1-Q4, R3-Q2)."""
    end = entry.clock_out_at or now or timezone.now()
    return max(0, int((end - entry.clock_in_at).total_seconds() // 60) - break_minutes(entry, end))


def counted_minutes(e: Employee, start: date, end: date) -> int:
    """Hours that count, on work days from start to end: closed entries that need no decision."""
    entries = TimeEntry.objects.prefetch_related("breaks").filter(
        employee=e, work_date__range=(start, end), status__in=COUNTED, clock_out_at__isnull=False,
    )
    return sum(worked_minutes(x) for x in entries)


def totals(e: Employee, today: date) -> dict:
    week = today - timedelta(days=today.weekday())
    return {
        "week_minutes": counted_minutes(e, week, today),
        "month_minutes": counted_minutes(e, today.replace(day=1), today),
    }


# --- Changes -----------------------------------------------------------------------------

def _locked(e: Employee) -> Employee:
    """Locks the row (no joins: Postgres cannot lock the nullable side of one), then reads the
    shifts and terms the rules need."""
    list(Employee.objects.select_for_update().filter(pk=e.pk).values_list("pk", flat=True))
    return Employee.objects.select_related("site").prefetch_related("terms", "shifts").get(pk=e.pk)


def _event(entry, action, via, at, station=None, late=False):
    ClockEvent.objects.create(
        employee=entry.employee, entry=entry, site=entry.site, station=station, action=action, via=via, at=at, late=late,
    )


def _check_can_clock_in(e: Employee, now: datetime) -> Window | None:
    """The shift this clock-in belongs to. Early and late clock-ins are fine (R1-Q14, R2-Q4).
    Temporary staff need a shift today; permanent staff on a day off wait for approval (R7-Q3)."""
    if e.hold and e.hold_at and e.hold_at <= local(now).date():
        raise ClockError("not_allowed", http.HTTP_403_FORBIDDEN)
    w = shift_now(e, now)
    if w is None and e.type == Employee.Type.TEMP:
        raise ClockError("no_shift", http.HTTP_400_BAD_REQUEST)
    return w


def _clock_in(e, site, now, method, via, station, w: Window | None) -> TimeEntry:
    flags, late = [], None
    if w is None:
        flags.append(Flag.NO_SHIFT)
    elif not TimeEntry.objects.filter(employee=e, work_date=w.day).exists():
        # Only the first clock-in of the shift can be late, not coming back or moving to another site.
        after = int((now - w.start).total_seconds() // 60)
        if after > site.late_after_minutes:
            flags.append(Flag.LATE)
            late = after
    entry = TimeEntry.objects.create(
        employee=e, site=site, work_date=w.day if w else local(now).date(),
        shift_start=w.start_text if w else "", shift_end=w.end_text if w else "",
        clock_in_at=now, clock_in_method=method, clock_in_station=station,
        close_by=(w.end + CLOSE_AFTER) if w else now + CLOSE_WITHOUT_SHIFT,
        status=Status.PENDING if w is None else Status.OPEN, flags=flags, late_minutes=late,
    )
    if via:  # Offsite clock-ins are not at a station: no line in its feed.
        _event(entry, Action.CLOCK_IN, via, now, station, late=late is not None)
    return entry


def _clock_out(entry, now, method, via=None, station=None, flag=None) -> TimeEntry:
    b = open_break(entry)
    if b:
        b.end_at = now
        b.save(update_fields=["end_at"])
    entry.clock_out_at = now
    entry.clock_out_method = method
    entry.clock_out_station = station
    if entry.status == Status.OPEN:
        entry.status = Status.NORMAL
    if flag:
        entry.flags = [*entry.flags, flag]
    entry.save()
    if via:
        _event(entry, Action.CLOCK_OUT, via, now, station)
    return entry


def _in_result(entry: TimeEntry) -> dict:
    return {
        "kind": "success", "action": "clock_in", "at": entry.clock_in_at, "site_name": entry.site.name,
        "shift": f"{entry.shift_start} – {entry.shift_end}" if entry.shift_start else None,
        "late_minutes": entry.late_minutes, "no_shift": Flag.NO_SHIFT in entry.flags,
    }


def _out_result(entry: TimeEntry) -> dict:
    return {
        "kind": "success", "action": "clock_out", "at": entry.clock_out_at, "site_name": entry.site.name,
        "worked_minutes": worked_minutes(entry),
    }


@transaction.atomic
def scan(e: Employee, station, now: datetime | None = None) -> dict:
    """The phone scanned a station QR: clock in, or out when already in at this site. At another
    site, closes that one first (site switch). The same scan within a minute changes nothing."""
    now = now or timezone.now()
    e = _locked(e)
    close_overdue(now, employee=e)
    site = station.site

    last = ClockEvent.objects.select_related("site").filter(employee=e).first()
    if (last and now - last.at < DOUBLE_SCAN and last.site_id == site.pk
            and last.action in (Action.CLOCK_IN, Action.CLOCK_OUT)):
        return {"kind": "duplicate", "action": last.action, "at": last.at, "site_name": last.site.name}

    entry = open_entry(e)
    if entry and entry.site_id == site.pk:
        return _out_result(_clock_out(entry, now, Method.QR, Via.QR, station))

    w = _check_can_clock_in(e, now)
    if entry:
        # Still clocked in at site A: A ends now, without the employee clocking out there.
        closed = _clock_out(entry, now, Method.SWITCH, flag=Flag.SITE_SWITCH)
        _event(closed, Action.CLOCK_OUT, Via.QR, now, None)
        new = _clock_in(e, site, now, Method.SWITCH, Via.QR, station, w)
        return {
            "kind": "site_switch", "at": now, "site_name": site.name, "closed_site_name": closed.site.name,
            "closed_worked_minutes": worked_minutes(closed), "late_minutes": new.late_minutes,
        }
    return _in_result(_clock_in(e, site, now, Method.QR, Via.QR, station, w))


@transaction.atomic
def station_action(e: Employee, station, action: str, now: datetime | None = None) -> dict:
    """Code and PIN at the station, then the button the employee pressed."""
    now = now or timezone.now()
    e = _locked(e)
    close_overdue(now, employee=e)
    entry = open_entry(e)
    if action == Action.CLOCK_IN:
        if entry and entry.site_id == station.site_id:
            raise ClockError("already_working")
        w = _check_can_clock_in(e, now)
        if entry:
            closed = _clock_out(entry, now, Method.SWITCH, flag=Flag.SITE_SWITCH)
            _event(closed, Action.CLOCK_OUT, Via.CODE, now, None)
        new = _clock_in(e, station.site, now, Method.CODE, Via.CODE, station, w)
        return {"action": action, "at": now, "late": new.late_minutes is not None}
    if entry is None:
        raise ClockError("not_working")
    if action == Action.CLOCK_OUT:
        _clock_out(entry, now, Method.CODE, Via.CODE, station)
    elif action == Action.BREAK_START:
        _start_break(entry, now, Via.CODE, station)
    else:
        _end_break(entry, now, Via.CODE, station)
    return {"action": action, "at": now, "late": False}


def _start_break(entry, now, via, station=None):
    if open_break(entry):
        raise ClockError("on_break")
    Break.objects.create(entry=entry, start_at=now)
    _event(entry, Action.BREAK_START, via, now, station)


def _end_break(entry, now, via, station=None):
    b = open_break(entry)
    if b is None:
        raise ClockError("not_on_break")
    b.end_at = now
    b.save(update_fields=["end_at"])
    _event(entry, Action.BREAK_END, via, now, station)


@transaction.atomic
def phone_break(e: Employee, start: bool, now: datetime | None = None) -> None:
    """Break buttons on the phone: no scan needed."""
    now = now or timezone.now()
    e = _locked(e)
    close_overdue(now, employee=e)
    entry = open_entry(e)
    if entry is None:
        raise ClockError("not_working")
    (_start_break if start else _end_break)(entry, now, Via.PHONE)


# --- History -----------------------------------------------------------------------------

MONTH_NAMES = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม",
               "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"]
# The status a day shows when its entries differ: whatever still needs someone comes first.
DAY_ORDER = [Status.OPEN, Status.PENDING, Status.AUTO_CLOSED, Status.REJECTED, Status.EDITED, Status.NORMAL]
HISTORY_MONTHS = 12


def month_label(d: date) -> str:
    return f"{MONTH_NAMES[d.month - 1]} {d.year + 543}"


def months(e: Employee, today: date) -> list[dict]:
    """This month back to the month they started, at most a year."""
    out, d = [], today.replace(day=1)
    while len(out) < HISTORY_MONTHS:
        out.append({"value": d.strftime("%Y-%m"), "label": month_label(d)})
        if (d.year, d.month) <= (e.start_date.year, e.start_date.month):
            break
        d = (d - timedelta(days=1)).replace(day=1)
    return out


def _note(entry: TimeEntry) -> str:
    if entry.status == Status.REJECTED:
        return f"เหตุผล: {entry.decision_note}" if entry.decision_note else ""
    if entry.status == Status.PENDING:
        if any(r.status == "pending" for r in entry.offsite_requests.all()):
            return f"รอทีมผู้บริหารของ{entry.site.name}อนุมัติ"
        return "วันที่ไม่มีกะ รอผู้บริหารสาขาหรือ HR อนุมัติ"
    if entry.status == Status.AUTO_CLOSED:
        return "ไม่ได้ออกงาน รอผู้บริหารแก้ไขเวลาออก"
    if entry.status == Status.EDITED:
        return entry.decision_note
    return ""


def history(e: Employee, month: date, now: datetime | None = None) -> list[dict]:
    """Day by day, newest first: one segment per entry, hours that count."""
    now = now or timezone.now()
    close_overdue(now, employee=e)
    first = month.replace(day=1)
    last = (first + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    entries = (
        TimeEntry.objects.select_related("site").prefetch_related("breaks", "offsite_requests")
        .filter(employee=e, work_date__range=(first, last)).order_by("work_date", "clock_in_at")
    )
    days: dict[date, list[TimeEntry]] = {}
    for x in entries:
        days.setdefault(x.work_date, []).append(x)
    out = []
    for day in sorted(days, reverse=True):
        xs = days[day]
        status = min((x.status for x in xs), key=DAY_ORDER.index)
        counted = [x for x in xs if x.status in COUNTED and x.clock_out_at]
        out.append({
            "date": day,
            "status": status,
            "segments": [{
                "site_name": x.site.name, "in": hhmm(x.clock_in_at),
                "out": hhmm(x.clock_out_at) if x.clock_out_at else None,
                "late": Flag.LATE in x.flags,
                "offsite": Method.OFFSITE in (x.clock_in_method, x.clock_out_method),
            } for x in xs],
            "break_minutes": sum(break_minutes(x, now) for x in xs),
            "worked_minutes": None if status == Status.OPEN else sum(worked_minutes(x) for x in counted),
            "note": next((n for n in map(_note, xs) if n), ""),
        })
    return out

"""Time entries in backoffice (backoffice/time-entries.md): adjusting temporary staff's times
before pay, and deciding permanent staff's days without a shift."""

import re
from datetime import datetime, time, timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import status as http
from rest_framework.exceptions import APIException

from accounts.models import StaffProfile
from attendance import offsite
from attendance.models import EntryChange, OffsiteRequest, TimeEntry
from attendance.services import BANGKOK, hhmm, local
from employees.models import Employee

Status, Method, Flag = TimeEntry.Status, TimeEntry.Method, TimeEntry.Flag
Req = OffsiteRequest.Status
Role = StaffProfile.Role

# What can be adjusted: closed entries, a rejected offsite one included (R6-Q3).
EDITABLE = (Status.NORMAL, Status.AUTO_CLOSED, Status.EDITED, Status.REJECTED)
HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


class EntryError(APIException):
    MESSAGES = {
        "not_found": "ไม่พบรายการนี้",
        "permanent": "พนักงานประจำไม่ต้องปรับเวลา",
        "still_working": "ยังทำงานอยู่ ปรับเวลาได้หลังออกงาน",
        "offsite_pending": "รายการนี้รอตัดสินคำขอนอกสถานที่ ตัดสินที่หน้าคำขอนอกสถานที่ก่อน",
        "status_changed": "รายการนี้ถูกเปลี่ยนไปแล้ว โหลดใหม่เพื่อดูสถานะล่าสุด",
        "own_entry": "รายการของตัวเองต้องให้ผู้บริหารคนอื่นในทีมหรือ HR อนุมัติ",
        "reason_required": "ใส่เหตุผล",
        "locked": "อนุมัติค่าแรงเดือนนี้แล้ว รายการถูกล็อก ให้แอดมินยกเลิกการอนุมัติก่อน",
        "invalid_time": "ใส่เวลาเข้าและออกแบบ HH:MM และเวลาออกต้องไม่เท่ากับเวลาเข้า",
    }

    def __init__(self, code: str, http_status: int):
        self.status_code = http_status
        super().__init__({"code": code, "detail": self.MESSAGES[code]})


def visible(profile: StaffProfile):
    """A site manager sees their sites (A2), HR and admins every site."""
    qs = TimeEntry.objects.select_related("employee", "site").prefetch_related(
        "breaks", "offsite_requests__decided_by", "changes__by",
    )
    if profile.role == Role.MANAGER:
        qs = qs.filter(site__in=profile.sites.all())
    return qs


def is_own(profile: StaffProfile, e: TimeEntry) -> bool:
    return e.employee.code == profile.code


def offsite_waiting(e: TimeEntry) -> bool:
    return any(r.status == Req.PENDING for r in e.offsite_requests.all())


def needs_adjust(e: TimeEntry) -> bool:
    """Temporary staff's closed entries nobody has adjusted or confirmed yet (R9-Q3)."""
    return e.employee.type == Employee.Type.TEMP and e.status in (Status.NORMAL, Status.AUTO_CLOSED)


def awaiting(e: TimeEntry) -> bool:
    """A permanent employee's day without a shift, clocked out, with no offsite request still
    waiting (those are decided on the offsite page)."""
    return (e.status == Status.PENDING and Flag.NO_SHIFT in e.flags and e.decided_at is None
            and e.clock_out_at is not None and not offsite_waiting(e))


def can_decide(profile: StaffProfile, e: TimeEntry) -> bool:
    return awaiting(e) and not is_own(profile, e)


def waiting(profile: StaffProfile) -> int:
    """The menu number (C3): entries to adjust, plus days without a shift this user may decide."""
    qs = visible(profile).filter(status__in=(Status.NORMAL, Status.AUTO_CLOSED, Status.PENDING))
    return sum(1 for e in qs if needs_adjust(e) or can_decide(profile, e))


def _log(e: TimeEntry, profile: StaffProfile, text: str, reason: str = "") -> None:
    EntryChange.objects.create(entry=e, at=timezone.now(), by=profile, text=text, reason=reason)


def _range(a, b) -> str:
    return f"{hhmm(a)}–{hhmm(b) if b else '?'}"


def _get(profile: StaffProfile, pk: int) -> TimeEntry:
    found = list(TimeEntry.objects.select_for_update().filter(pk=pk).values_list("pk", flat=True))
    e = visible(profile).filter(pk__in=found).first()
    if e is None:
        raise EntryError("not_found", http.HTTP_404_NOT_FOUND)
    return e


def _check_editable(e: TimeEntry) -> None:
    if e.employee.type != Employee.Type.TEMP:
        raise EntryError("permanent", http.HTTP_403_FORBIDDEN)
    if e.clock_out_at is None and e.status in (Status.OPEN, Status.PENDING):
        raise EntryError("still_working", http.HTTP_409_CONFLICT)
    if offsite_waiting(e):
        raise EntryError("offsite_pending", http.HTTP_409_CONFLICT)
    if e.status not in EDITABLE:
        raise EntryError("status_changed", http.HTTP_409_CONFLICT)
    from attendance.payroll import is_locked  # payroll imports this module

    if is_locked(e):
        raise EntryError("locked", http.HTTP_409_CONFLICT)


def _at(day, hm: str) -> datetime:
    h, m = map(int, hm.split(":"))
    return datetime.combine(day, time(h, m), tzinfo=BANGKOK)


@transaction.atomic
def edit(profile: StaffProfile, pk: int, in_hm: str, out_hm: str, reason: str) -> TimeEntry:
    """New clock-in and clock-out times on the day it was clocked in; an out time before the in
    time is the next day (shifts past midnight). Breaks stay as they were (OQ-14)."""
    e = _get(profile, pk)
    _check_editable(e)
    if not reason.strip():
        raise EntryError("reason_required", http.HTTP_400_BAD_REQUEST)
    if not (HHMM.match(in_hm or "") and HHMM.match(out_hm or "")) or in_hm == out_hm:
        raise EntryError("invalid_time", http.HTTP_400_BAD_REQUEST)
    new_in = _at(local(e.clock_in_at).date(), in_hm)
    new_out = _at(new_in.date(), out_hm)
    if new_out <= new_in:
        new_out += timedelta(days=1)
    before = _range(e.clock_in_at, e.clock_out_at)
    if e.original_in_at is None:
        e.original_in_at, e.original_out_at = e.clock_in_at, e.clock_out_at
    if new_in != e.clock_in_at:
        e.clock_in_at, e.clock_in_method, e.clock_in_station = new_in, Method.BACKOFFICE, None
    if new_out != e.clock_out_at:
        e.clock_out_at, e.clock_out_method, e.clock_out_station = new_out, Method.BACKOFFICE, None
    e.status, e.decision_note = Status.EDITED, ""
    e.save()
    _log(e, profile, f"ปรับเวลา {before} เป็น {_range(new_in, new_out)}", reason.strip())
    return visible(profile).get(pk=e.pk)


@transaction.atomic
def confirm(profile: StaffProfile, pk: int) -> TimeEntry:
    """The times are right as clocked. Not for an entry the system closed: it has no clock-out."""
    e = _get(profile, pk)
    _check_editable(e)
    if e.status != Status.NORMAL:
        raise EntryError("status_changed", http.HTTP_409_CONFLICT)
    e.status = Status.EDITED
    e.save(update_fields=["status"])
    _log(e, profile, f"ยืนยันเวลา {_range(e.clock_in_at, e.clock_out_at)} ตามที่ลงไว้")
    return visible(profile).get(pk=e.pk)


@transaction.atomic
def decide(profile: StaffProfile, pk: int, approve: bool, reason: str = "") -> TimeEntry:
    """A permanent employee's day without a shift (R7-Q3, R9-Q2). Never their own (R1-Q6)."""
    e = _get(profile, pk)
    if not awaiting(e):
        raise EntryError("status_changed", http.HTTP_409_CONFLICT)
    if is_own(profile, e):
        raise EntryError("own_entry", http.HTTP_403_FORBIDDEN)
    if not approve and not reason.strip():
        raise EntryError("reason_required", http.HTTP_400_BAD_REQUEST)
    e.decided_by, e.decided_at = profile, timezone.now()
    e.save(update_fields=["decided_by", "decided_at"])
    if approve:
        offsite.settle(e)
        _log(e, profile, "อนุมัติการลงเวลาในวันที่ไม่มีกะ")
    else:
        e.status, e.decision_note = Status.REJECTED, reason.strip()
        e.save(update_fields=["status", "decision_note"])
        _log(e, profile, "ไม่อนุมัติการลงเวลาในวันที่ไม่มีกะ", reason.strip())
    return visible(profile).get(pk=e.pk)


def history(e: TimeEntry) -> list[dict]:
    """Backoffice changes and offsite decisions, newest first."""
    rows = [(c.at, c.by.name, c.text, c.reason) for c in e.changes.all()]
    for r in e.offsite_requests.all():
        if r.decided_at:
            what = "อนุมัติ" if r.status == Req.APPROVED else "ไม่อนุมัติ"
            side = "เข้างาน" if r.action == OffsiteRequest.Action.IN else "ออกงาน"
            rows.append((r.decided_at, r.decided_by.name if r.decided_by else "", f"{what}คำขอนอกสถานที่ ({side})", r.decision_note))
    rows.sort(key=lambda x: x[0], reverse=True)
    return [{"at": local(at).date(), "by": by, "text": text, "reason": reason} for at, by, text, reason in rows]

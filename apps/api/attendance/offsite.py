"""Clocking in or out away from the site, and deciding those requests
(timeclock/clock-in-out.md, backoffice/offsite-approvals.md)."""

import logging
from datetime import datetime

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework import status as http
from rest_framework.exceptions import APIException

from accounts.models import StaffProfile
from attendance import services
from attendance.models import OffsiteRequest, TimeEntry
from attendance.services import ClockError, Flag, Method, Status
from employees.models import Employee

log = logging.getLogger(__name__)
Role = StaffProfile.Role
Req = OffsiteRequest.Status

REASON_MIN = 10


class DecideError(APIException):
    MESSAGES = {
        "not_found": "ไม่พบคำขอนี้",
        "own_request": "คำขอของตัวเองต้องให้ผู้บริหารคนอื่นในทีมหรือ HR อนุมัติ",
        "status_changed": "คำขอนี้ถูกตัดสินไปแล้ว โหลดใหม่เพื่อดูผล",
        "reason_required": "ใส่เหตุผลที่ไม่อนุมัติ",
    }

    def __init__(self, code: str, http_status: int):
        self.status_code = http_status
        super().__init__({"code": code, "detail": self.MESSAGES[code]})


# --- Sending -----------------------------------------------------------------------------

@transaction.atomic
def send(e: Employee, *, site_code: str, action: str, reason: str, lat=None, lng=None, accuracy=None,
         now: datetime | None = None) -> OffsiteRequest:
    """Clock-in: opens an entry that waits for approval. Clock-out: closes the open entry, which
    then waits for approval too. The same rules as at the station: no shift, no clock-in."""
    now = now or timezone.now()
    e = services._locked(e)
    services.close_overdue(now, employee=e)
    if site_code != e.site.code:
        raise ClockError("wrong_site", http.HTTP_400_BAD_REQUEST)
    entry = services.open_entry(e)
    if action == OffsiteRequest.Action.IN:
        if entry:
            waiting = entry.offsite_requests.filter(action=OffsiteRequest.Action.IN, status=Req.PENDING).exists()
            raise ClockError("already_pending" if waiting else "already_working")
        w = services._check_can_clock_in(e, now)
        entry = services._clock_in(e, e.site, now, Method.OFFSITE, None, None, w)
    else:
        if entry is None:
            raise ClockError("not_working")
        services._clock_out(entry, now, Method.OFFSITE)
    entry.status = Status.PENDING
    entry.save(update_fields=["status"])
    req = OffsiteRequest.objects.create(
        employee=e, entry=entry, site=e.site, action=action, at=now,
        lat=lat, lng=lng, accuracy=accuracy, reason=reason.strip(),
    )
    transaction.on_commit(lambda: _tell_managers(req))
    return req


def _tell_managers(req: OffsiteRequest) -> None:
    """Email the site's managers (C3); the badge on the backoffice menu counts it too."""
    to = [
        p.user.email for p in StaffProfile.objects.select_related("user")
        .filter(role=Role.MANAGER, sites=req.site, user__is_active=True).exclude(code=req.employee.code)
        if p.user.email
    ]
    if not to:
        return
    what = "เข้างาน" if req.action == OffsiteRequest.Action.IN else "ออกงาน"
    at = services.local(req.at)
    try:
        send_mail(
            f"คำขอ{what}นอกสถานที่รออนุมัติ: {req.employee.name}",
            f"{req.employee.name} ({req.employee.code}) ขอ{what}นอกสถานที่ {at:%d/%m} เวลา {at:%H:%M} "
            f"สังกัด{req.site.name}\nเหตุผล: {req.reason}\n\nเปิด backoffice > คำขอนอกสถานที่ เพื่ออนุมัติหรือไม่อนุมัติ",
            settings.DEFAULT_FROM_EMAIL, to,
        )
    except Exception:  # The badge still shows it; a mail server problem must not lose the request.
        log.exception("Could not email managers about offsite request %s", req.pk)


# --- Deciding ----------------------------------------------------------------------------

def visible(profile: StaffProfile):
    qs = OffsiteRequest.objects.select_related("employee", "site", "entry", "decided_by")
    if profile.role == Role.MANAGER:
        qs = qs.filter(site__in=profile.sites.all())
    return qs


def is_own(profile: StaffProfile, req: OffsiteRequest) -> bool:
    return req.employee.code == profile.code


def can_decide(profile: StaffProfile, req: OffsiteRequest) -> bool:
    """A site manager decides their sites (visible() already checked that), HR and admins any;
    nobody decides their own (R1-Q6, R6-Q1)."""
    return req.status == Req.PENDING and not is_own(profile, req)


def waiting(profile: StaffProfile) -> int:
    return sum(1 for r in visible(profile).filter(status=Req.PENDING) if not is_own(profile, r))


def settle(entry: TimeEntry) -> None:
    """The entry's status from its requests: any rejected, it does not count; any waiting, it
    waits; all approved, it counts like any other."""
    reqs = list(entry.offsite_requests.all())
    if any(r.status == Req.REJECTED for r in reqs):
        entry.status = Status.REJECTED
        entry.decision_note = next(r.decision_note for r in reqs if r.status == Req.REJECTED)
    elif any(r.status == Req.PENDING for r in reqs):
        entry.status = Status.PENDING
    elif entry.status == Status.AUTO_CLOSED:
        return
    elif Flag.NO_SHIFT in entry.flags and entry.decided_at is None:
        entry.status = Status.PENDING  # The day off still needs its own approval (time-entries.md).
    else:
        entry.status = Status.OPEN if entry.clock_out_at is None else Status.NORMAL
    entry.save(update_fields=["status", "decision_note"])


@transaction.atomic
def decide(profile: StaffProfile, pk: int, approve: bool, reason: str = "") -> OffsiteRequest:
    req = visible(profile).select_for_update(of=("self",)).filter(pk=pk).first()
    if req is None:
        raise DecideError("not_found", http.HTTP_404_NOT_FOUND)
    if is_own(profile, req):
        raise DecideError("own_request", http.HTTP_403_FORBIDDEN)
    if req.status != Req.PENDING:
        raise DecideError("status_changed", http.HTTP_409_CONFLICT)
    if not approve and not reason.strip():
        raise DecideError("reason_required", http.HTTP_400_BAD_REQUEST)
    req.status = Req.APPROVED if approve else Req.REJECTED
    req.decided_by = profile
    req.decided_at = timezone.now()
    req.decision_note = reason.strip()
    req.save()
    settle(req.entry)
    return req

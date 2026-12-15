"""Backoffice API for time entries (backoffice/time-entries.md), mounted at
/api/backoffice/time-entries/. Site managers see their sites; HR and admins see all."""

from datetime import timedelta

from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.response import Response

from accounts.authentication import staff
from attendance import entries, payroll, services
from attendance.models import TimeEntry
from recruitment.models import Site
from recruitment.services import bangkok_today

Status, Method, Flag = TimeEntry.Status, TimeEntry.Method, TimeEntry.Flag

# How far back the list goes; anything still waiting shows whatever its age.
DAYS_BACK = 92
METHOD = {
    Method.QR: "qr", Method.CODE: "code", Method.OFFSITE: "offsite",
    Method.SWITCH: "site_switch", Method.BACKOFFICE: "manual",
}


def _status(e: TimeEntry) -> str:
    if e.clock_out_at is None and e.status in services.RUNNING:
        return "open"  # Working, whatever waits on it (it is decided after the clock-out).
    return {Status.PENDING: "pending"}.get(e.status, e.status)


def data(e: TimeEntry, profile, history: bool = True) -> dict:
    emp, status = e.employee, _status(e)
    return {
        "id": e.pk,
        "employee_code": emp.code,
        "first_name": emp.first_name,
        "last_name": emp.last_name,
        "nickname": emp.nickname,
        "employee_type": emp.type,
        "site_id": e.site.code,
        "date": e.work_date,
        "shift": {"start": e.shift_start, "end": e.shift_end} if e.shift_start else None,
        "in": services.hhmm(e.clock_in_at),
        "in_method": METHOD[e.clock_in_method],
        "out": services.hhmm(e.clock_out_at) if e.clock_out_at else None,
        "out_method": METHOD.get(e.clock_out_method) or ("auto" if e.status == Status.AUTO_CLOSED else None),
        "breaks": [
            {"start": services.hhmm(b.start_at), "end": services.hhmm(b.end_at)} for b in e.breaks.all() if b.end_at
        ],
        "original": {
            "in": services.hhmm(e.original_in_at),
            "out": services.hhmm(e.original_out_at) if e.original_out_at else None,
        } if e.original_in_at else None,
        "status": status,
        "pending": None if status != "pending" else ("offsite" if entries.offsite_waiting(e) else "no_shift"),
        "site_switch": Flag.SITE_SWITCH in e.flags,
        "rejected_note": e.decision_note if e.status == Status.REJECTED else "",
        "own": entries.is_own(profile, e),
        "history": entries.history(e) if history else [],
    }


@api_view(["GET"])
def entry_list(request):
    """`{entries, late_thresholds, locked_months}`: the last 92 days, plus older entries still
    waiting. Locked months are those with an approved pay document (payroll.md)."""
    profile = staff(request)
    services.close_overdue()
    since = bangkok_today() - timedelta(days=DAYS_BACK)
    waiting = (Status.NORMAL, Status.AUTO_CLOSED, Status.PENDING)
    rows = entries.visible(profile).filter(work_date__gte=since) | entries.visible(profile).filter(status__in=waiting)
    return Response({
        "entries": [data(e, profile) for e in rows.distinct().order_by("-clock_in_at")],
        "late_thresholds": {s.code: s.late_after_minutes for s in Site.objects.all()},
        "locked_months": payroll.locked_months(),
    })


@api_view(["GET"])
def summary(request):
    """`{waiting}`: the menu number (C3)."""
    services.close_overdue()
    return Response({"waiting": entries.waiting(staff(request))})


class EditSerializer(serializers.Serializer):
    # Times are checked by entries.edit, so every bad time answers with `invalid_time`.
    out = serializers.CharField(allow_blank=True, required=False, default="")
    reason = serializers.CharField(max_length=300, allow_blank=True, required=False, default="")


class ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300, allow_blank=True, required=False, default="")


@api_view(["POST"])
def edit(request, pk: int):
    """`{in, out, reason}` "HH:MM": temporary staff only. 409 `still_working`,
    `offsite_pending`, `status_changed`; 400 `reason_required`, `invalid_time`."""
    body = EditSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    profile, v = staff(request), body.validated_data
    in_hm = str(request.data.get("in") or "")
    return Response({"entry": data(entries.edit(profile, pk, in_hm, v["out"], v["reason"]), profile)})


@api_view(["POST"])
def confirm(request, pk: int):
    """The times are right as clocked."""
    profile = staff(request)
    return Response({"entry": data(entries.confirm(profile, pk), profile)})


@api_view(["POST"])
def approve(request, pk: int):
    """A permanent employee's day without a shift. 403 `own_entry`, 409 `status_changed`."""
    profile = staff(request)
    return Response({"entry": data(entries.decide(profile, pk, approve=True), profile)})


@api_view(["POST"])
def reject(request, pk: int):
    """`{reason}`, required."""
    body = ReasonSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    profile = staff(request)
    return Response({"entry": data(entries.decide(profile, pk, approve=False, reason=body.validated_data["reason"]), profile)})

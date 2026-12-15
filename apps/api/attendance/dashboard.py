"""Backoffice API for the dashboard (backoffice/dashboard.md), mounted at /api/backoffice/dashboard/.

Everyone expected at work on one day, with where they stand: working, late, on a break, offsite
waiting, clocked out, closed by the system, on leave or not arrived. Site managers see their sites.
"""

from datetime import date

from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from accounts.authentication import staff
from accounts.models import StaffProfile
from attendance import entries, services
from attendance.models import TimeEntry
from employees import records
from employees.models import Employee
from recruitment.models import Site
from recruitment.services import BANGKOK, bangkok_today

Status, Flag = TimeEntry.Status, TimeEntry.Flag


def presence(x: TimeEntry, past: bool) -> str:
    if entries.offsite_waiting(x):
        return "offsite_pending"
    if x.clock_out_at is not None:
        return "auto_closed" if x.status == Status.AUTO_CLOSED else "clocked_out"
    if past:
        # Still open on a day that is over: the system closes it; treat it as closed.
        return "auto_closed"
    if services.open_break(x):
        return "on_break"
    return "late" if Flag.LATE in x.flags else "working"


def _sites(profile: StaffProfile, site: str):
    qs = profile.sites.all() if profile.role == StaffProfile.Role.MANAGER else Site.objects.all()
    return qs if site in ("", "all") else qs.filter(code=site)


@api_view(["GET"])
def dashboard(request):
    """`?date=YYYY-MM-DD&site=<code|all>` → `{date, today, now, entries}`. A day after today: 400."""
    today = bangkok_today()
    raw = request.query_params.get("date") or today.isoformat()
    try:
        day = date.fromisoformat(raw)
    except ValueError:
        return Response({"code": "invalid_date", "detail": "วันที่ต้องเป็น YYYY-MM-DD"}, status=status.HTTP_400_BAD_REQUEST)
    if day > today:
        return Response({"code": "invalid_date", "detail": "ดูวันในอนาคตไม่ได้"}, status=status.HTTP_400_BAD_REQUEST)
    profile = staff(request)
    sites = {s.pk: s for s in _sites(profile, request.query_params.get("site", "all"))}
    services.close_overdue()
    past = day < today

    # The latest entry of the day for each person, at any of the visible sites.
    latest: dict[int, TimeEntry] = {}
    for x in (TimeEntry.objects.filter(work_date=day, site_id__in=sites)
              .exclude(status=Status.REJECTED).prefetch_related("breaks", "offsite_requests").order_by("clock_in_at")):
        latest[x.employee_id] = x

    people = Employee.objects.filter(pk__in=latest) | Employee.objects.filter(site_id__in=sites)
    rows = []
    for e in people.distinct().prefetch_related("shifts", "terms", "leaves"):
        x = latest.get(e.pk)
        if x is None and not records.works_on(e, day):
            continue
        shift = (x.shift_start, x.shift_end) if x and x.shift_start else None
        if shift is None:
            s = records.shift_on(e, day)
            if s is None or (x is None and records.weekday_code(day) not in s.days):
                continue
            shift = (s.start, s.end)
        leave = records.leave_on(e, day) if x is None else None
        rows.append({
            "id": str(x.pk) if x else f"{e.code}-{day}",
            "code": e.code,
            "first_name": e.first_name,
            "last_name": e.last_name,
            "site_id": (x.site if x else e.site).code,
            "site_name": sites.get(x.site_id if x else e.site_id, x.site if x else e.site).name,
            "shift": f"{shift[0]}–{shift[1]}",
            "clock_in": services.hhmm(x.clock_in_at) if x else None,
            "clock_out": services.hhmm(x.clock_out_at) if x and x.clock_out_at else None,
            "status": presence(x, past) if x else "on_leave" if leave else "not_arrived",
            "leave": leave.type if leave else None,
        })
    return Response({
        "date": day, "today": today, "now": timezone.now().astimezone(BANGKOK).strftime("%H:%M"),
        "entries": rows,
    })

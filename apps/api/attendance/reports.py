"""Backoffice API for reports (backoffice/reports.md), mounted at /api/backoffice/reports/.

Read only: the time entries of a chosen range. The page works out hours, late, absent and
early leaving from them and from the employees' shifts and leave. Site managers see their sites.
"""

from datetime import date

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from accounts.authentication import staff
from attendance import entries, services
from attendance.entries_views import data
from recruitment.models import Site

MAX_DAYS = 366


def _date(v: str | None) -> date | None:
    try:
        return date.fromisoformat(v or "")
    except ValueError:
        return None


@api_view(["GET"])
def report(request):
    """`?from=YYYY-MM-DD&to=YYYY-MM-DD` → `{from, to, entries, late_thresholds}`.
    400 `invalid_range`: a date is missing, the start is after the end, or more than 366 days."""
    start, end = _date(request.query_params.get("from")), _date(request.query_params.get("to"))
    if start is None or end is None:
        return Response({"code": "invalid_range", "detail": "เลือกวันเริ่มและวันสิ้นสุด"}, status=status.HTTP_400_BAD_REQUEST)
    if start > end:
        return Response({"code": "invalid_range", "detail": "วันเริ่มต้องไม่อยู่หลังวันสิ้นสุด"}, status=status.HTTP_400_BAD_REQUEST)
    if (end - start).days + 1 > MAX_DAYS:
        return Response({"code": "invalid_range", "detail": f"เลือกได้ไม่เกิน {MAX_DAYS} วัน"}, status=status.HTTP_400_BAD_REQUEST)
    profile = staff(request)
    services.close_overdue()
    rows = entries.visible(profile).filter(work_date__range=(start, end)).order_by("clock_in_at")
    return Response({
        "from": start, "to": end,
        "entries": [data(e, profile, history=False) for e in rows],
        "late_thresholds": {s.code: s.late_after_minutes for s in Site.objects.all()},
    })

"""Backoffice API for offsite requests (backoffice/offsite-approvals.md). Site managers see the
requests of their sites; HR and admins see all."""

from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.response import Response

from accounts.authentication import staff
from attendance import offsite
from attendance.models import OffsiteRequest
from attendance.services import hhmm, local
from recruitment.models import Site


def data(r: OffsiteRequest, profile) -> dict:
    e, entry = r.employee, r.entry
    return {
        "id": r.pk,
        "number": r.number,
        "employee_code": e.code,
        "first_name": e.first_name,
        "last_name": e.last_name,
        "nickname": e.nickname,
        "site_id": r.site.code,
        "action": r.action,
        "date": local(r.at).date(),
        "time": hhmm(r.at),
        "shift": {"start": entry.shift_start, "end": entry.shift_end} if entry.shift_start else None,
        "location": {"lat": r.lat, "lng": r.lng, "accuracy": r.accuracy} if r.lat is not None else None,
        "reason": r.reason,
        "status": r.status,
        "decision": {
            "by": r.decided_by.name if r.decided_by else "", "at": local(r.decided_at).date(), "note": r.decision_note,
        } if r.decided_at else None,
        "own": offsite.is_own(profile, r),
        "can_decide": offsite.can_decide(profile, r),
    }


@api_view(["GET"])
def requests(request):
    """`{requests, site_locations}`: every request this user may see, and where each site is."""
    profile = staff(request)
    rows = offsite.visible(profile).order_by("-at")
    return Response({
        "requests": [data(r, profile) for r in rows],
        "site_locations": {
            s.code: {"lat": s.lat, "lng": s.lng} for s in Site.objects.filter(lat__isnull=False, lng__isnull=False)
        },
    })


@api_view(["GET"])
def summary(request):
    """`{waiting}`: the number on the menu, requests this user can decide (C3)."""
    return Response({"waiting": offsite.waiting(staff(request))})


class RejectSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300, allow_blank=True, required=False, default="")


@api_view(["POST"])
def approve(request, pk: int):
    """Counts the hours (once every request on the entry is approved). 404 for another site's
    request, 403 `own_request`, 409 `status_changed`."""
    profile = staff(request)
    return Response({"request": data(offsite.decide(profile, pk, approve=True), profile)})


@api_view(["POST"])
def reject(request, pk: int):
    """`{reason}`, required: the employee sees it in their history. Final (R6-Q3)."""
    body = RejectSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    profile = staff(request)
    req = offsite.decide(profile, pk, approve=False, reason=body.validated_data["reason"])
    return Response({"request": data(req, profile)})

"""Backoffice API for Station computers (backoffice/stations.md). HR and admins only."""

from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from accounts.authentication import IsBackofficeUser, staff
from accounts.models import StaffProfile
from recruitment.models import Site
from recruitment.services import BANGKOK
from stations import services
from stations.models import Station

DAY_INDEX = {code: i for i, code in enumerate(["mon", "tue", "wed", "thu", "fri", "sat", "sun"])}
NAME_TAKEN = "สาขานี้มีเครื่องชื่อนี้แล้ว"


class IsStationAdmin(IsBackofficeUser):
    """HR and admins. Site managers do not see the Stations page (A1, OQ-21)."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        if staff(request).role == StaffProfile.Role.MANAGER:
            raise PermissionDenied("หน้านี้สำหรับ HR และแอดมิน")
        return True


def local(value):
    """Bangkok time as "YYYY-MM-DDTHH:mm", the format the backoffice pages use."""
    return value and timezone.localtime(value, BANGKOK).strftime("%Y-%m-%dT%H:%M")


def person(user):
    return user and (user.get_full_name() or user.username)


def station_data(s: Station) -> dict:
    return {
        "id": str(s.pk),
        "site_id": s.site.code,
        "name": s.name,
        "status": services.status(s),
        "created_at": local(s.created_at),
        "created_by": person(s.created_by),
        "code_expires_at": local(s.code_expires_at) if not s.registered_at else None,
        "registered_at": local(s.registered_at),
        "last_seen_at": local(s.last_seen_at),
        "revoked": {"at": local(s.revoked_at), "by": person(s.revoked_by)} if s.revoked_at else None,
    }


def site_data(site: Site) -> dict:
    return {
        "id": site.code,
        "name": site.name,
        "hours": {
            "days": sorted(DAY_INDEX[d] for d in site.open_days if d in DAY_INDEX),
            "start": site.opens_at.strftime("%H:%M"),
            "end": site.closes_at.strftime("%H:%M"),
        },
    }


def _all():
    return Station.objects.select_related("site", "created_by", "revoked_by")


def _get(pk) -> Station:
    return get_object_or_404(_all(), pk=pk)


class NameSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=40, error_messages={"blank": "ตั้งชื่อเครื่อง", "max_length": "ไม่เกิน 40 ตัวอักษร"})


class NewStationSerializer(NameSerializer):
    site = serializers.SlugRelatedField(
        slug_field="code", queryset=Site.objects.all(),
        error_messages={"does_not_exist": "ไม่มีสาขานี้", "required": "เลือกสาขา", "null": "เลือกสาขา"},
    )


def _name_taken(site, name, exclude=None) -> bool:
    return Station.objects.filter(site=site, name=name, revoked_at__isnull=True).exclude(pk=exclude).exists()


def _taken() -> Response:
    return Response({"name": [NAME_TAKEN]}, status=status.HTTP_400_BAD_REQUEST)


@api_view(["GET", "POST"])
@permission_classes([IsStationAdmin])
def stations(request):
    """GET: every station of every site, revoked ones included, with each site's opening hours.
    POST `{site, name}`: a new station waiting for setup. The answer holds its code, shown once."""
    if request.method == "GET":
        return Response({
            "stations": [station_data(s) for s in _all()],
            "sites": [site_data(s) for s in Site.objects.order_by("name")],
            "now": local(timezone.now()),
        })
    data = NewStationSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    site, name = data.validated_data["site"], data.validated_data["name"].strip()
    if _name_taken(site, name):
        return _taken()
    try:
        with transaction.atomic():
            station = Station.objects.create(site=site, name=name, created_by=request.user)
    except IntegrityError:
        return _taken()
    code = services.issue_code(station)
    return Response({"station": station_data(_get(station.pk)), "code": code}, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsStationAdmin])
def station(request, pk):
    """PATCH `{name}`: rename. DELETE: take away a station that was never set up, with its code."""
    s = _get(pk)
    if request.method == "DELETE":
        if s.registered_at or s.revoked_at:
            return Response({"detail": "เครื่องนี้ลงทะเบียนแล้ว ใช้ยกเลิกเครื่องแทน"}, status=status.HTTP_409_CONFLICT)
        s.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    if s.revoked_at:
        return Response({"detail": "เครื่องนี้ถูกยกเลิกแล้ว"}, status=status.HTTP_409_CONFLICT)
    data = NameSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    name = data.validated_data["name"].strip()
    if _name_taken(s.site, name, exclude=s.pk):
        return _taken()
    s.name = name
    s.save(update_fields=["name"])
    return Response({"station": station_data(s)})


@api_view(["POST"])
@permission_classes([IsStationAdmin])
def new_code(request, pk):
    """A new setup code for a station that is not set up yet. The old code stops working."""
    s = _get(pk)
    if s.registered_at or s.revoked_at:
        return Response({"detail": "เครื่องนี้ลงทะเบียนแล้ว"}, status=status.HTTP_409_CONFLICT)
    code = services.issue_code(s)
    return Response({"station": station_data(s), "code": code})


@api_view(["POST"])
@permission_classes([IsStationAdmin])
def revoke(request, pk):
    """Stops the device: its QR is refused at once and its screen asks to be set up again."""
    s = _get(pk)
    if not s.revoked_at:
        s.revoked_at = timezone.now()
        s.revoked_by = request.user
        s.code_hash = None
        s.save(update_fields=["revoked_at", "revoked_by", "code_hash"])
    return Response({"station": station_data(s)})

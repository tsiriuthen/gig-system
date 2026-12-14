from django.db.models import Prefetch
from django.utils.cache import patch_cache_control
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from recruitment.models import District, Province, Site, Subdistrict
from recruitment.serializers import ApplicationCreatedSerializer, ApplicationSerializer, SiteSerializer
from recruitment.services import ALREADY_EMPLOYEE, ApplicationRejected

# The register page is public: no sign-in, so no session and no CSRF check.
PUBLIC = authentication_classes([])

REJECTED_DETAIL = {
    "duplicate_pending": "เบอร์นี้ส่งใบสมัครไว้แล้ว อยู่ระหว่างพิจารณา",
    ALREADY_EMPLOYEE: "เบอร์นี้เป็นพนักงานอยู่แล้ว เข้าสู่ระบบที่ Timeclock",
}


class ApplicationThrottle(AnonRateThrottle):
    """Sends per IP address, to slow down spam. The rate is REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["applications"]."""

    scope = "applications"


@api_view(["GET"])
@PUBLIC
def sites(request):
    """Sites that are hiring now, for step 2 of the form."""
    return Response(SiteSerializer(Site.objects.filter(is_hiring=True), many=True).data)


@api_view(["GET"])
@PUBLIC
def address(request):
    """Every province, with its districts and subdistricts, for the address pickers.

    One request for the whole tree: the form filters it locally as the applicant types.
    The list changes rarely, so browsers may keep it for a day.
    """
    provinces = Province.objects.prefetch_related(
        Prefetch(
            "districts",
            queryset=District.objects.prefetch_related(
                Prefetch("subdistricts", queryset=Subdistrict.objects.only("code", "name", "zipcode", "district_id"))
            ),
        )
    )
    data = [
        {
            "id": p.code,
            "name": p.name,
            "districts": [
                {
                    "id": d.code,
                    "name": d.name,
                    "subdistricts": [{"id": s.code, "name": s.name, "zipcode": s.zipcode} for s in d.subdistricts.all()],
                }
                for d in p.districts.all()
            ],
        }
        for p in provinces
    ]
    response = Response(data)
    patch_cache_control(response, public=True, max_age=60 * 60 * 24)
    return response


@api_view(["POST"])
@PUBLIC
@throttle_classes([ApplicationThrottle])
def applications(request):
    """Send an application.

    201 with the application number; 400 with a message per field; 409 with `code`
    `duplicate_pending` (this phone already waits for review) or `already_employee`.
    """
    serializer = ApplicationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        application = serializer.save()
    except ApplicationRejected as rejected:
        return Response(
            {"code": rejected.code, "detail": REJECTED_DETAIL[rejected.code]},
            status=status.HTTP_409_CONFLICT,
        )
    return Response(ApplicationCreatedSerializer(application).data, status=status.HTTP_201_CREATED)

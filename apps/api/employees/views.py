from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.models import Position
from employees.services import rate_info
from recruitment.models import Site
from recruitment.services import bangkok_today


@api_view(["GET"])
def positions(request):
    """Positions that can be picked for a new hire: switched-off ones are left out (R16-Q2)."""
    return Response([{"id": p.code, "name": p.name} for p in Position.objects.filter(is_active=True)])


@api_view(["GET"])
def rate(request):
    """Hourly rate for ?site=&position= today, and any rate set to start later. Both may be null."""
    site = get_object_or_404(Site, code=request.query_params.get("site"))
    position = get_object_or_404(Position, code=request.query_params.get("position"))
    return Response(rate_info(site, position, bangkok_today()))

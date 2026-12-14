"""Mounted at /api/timeclock/station/ next to stations.device_urls, inside the station cookie's path."""

from django.urls import path

from attendance import station

urlpatterns = [
    path("keypad/lookup/", station.lookup),
    path("keypad/pin/", station.pin),
    path("keypad/action/", station.action),
    path("feed/", station.feed),
]

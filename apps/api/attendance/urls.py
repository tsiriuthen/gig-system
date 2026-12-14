"""Mounted at /api/timeclock/clock/, inside the employee cookie's path."""

from django.urls import path

from attendance import views

urlpatterns = [
    path("", views.now),
    path("scan/", views.scan),
    path("break/start/", views.break_start),
    path("break/end/", views.break_end),
    path("history/", views.history),
    path("offsite/", views.offsite_request),
]

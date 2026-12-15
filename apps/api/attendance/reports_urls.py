"""Mounted at /api/backoffice/reports/."""

from django.urls import path

from attendance import reports as views

urlpatterns = [path("", views.report)]

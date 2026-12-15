"""Mounted at /api/backoffice/dashboard/."""

from django.urls import path

from attendance import dashboard as views

urlpatterns = [path("", views.dashboard)]

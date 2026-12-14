"""Mounted at /api/backoffice/offsite/."""

from django.urls import path

from attendance import backoffice as views

urlpatterns = [
    path("", views.requests),
    path("summary/", views.summary),
    path("<int:pk>/approve/", views.approve),
    path("<int:pk>/reject/", views.reject),
]

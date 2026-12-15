"""Mounted at /api/backoffice/time-entries/."""

from django.urls import path

from attendance import entries_views as views

urlpatterns = [
    path("", views.entry_list),
    path("summary/", views.summary),
    path("<int:pk>/edit/", views.edit),
    path("<int:pk>/confirm/", views.confirm),
    path("<int:pk>/approve/", views.approve),
    path("<int:pk>/reject/", views.reject),
]

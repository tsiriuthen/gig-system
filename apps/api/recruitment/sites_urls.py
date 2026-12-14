"""Mounted at /api/backoffice/sites/."""

from django.urls import path

from recruitment import sites as views

urlpatterns = [
    path("", views.site_list),
    path("<slug:code>/", views.save),
    path("<slug:code>/managers/", views.add_manager),
    path("<slug:code>/managers/<str:manager>/remove/", views.remove_manager),
    path("<slug:code>/close/", views.close),
    path("<slug:code>/reopen/", views.reopen),
]

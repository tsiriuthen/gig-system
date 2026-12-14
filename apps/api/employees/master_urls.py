"""Mounted at /api/backoffice/settings/."""

from django.urls import path

from employees import master as views

urlpatterns = [
    path("", views.settings_data),
    path("users/", views.add_user),
    path("users/<str:code>/<slug:action>/", views.user_action),
    path("positions/", views.add_position),
    path("positions/<slug:code>/<slug:action>/", views.position_action),
    path("rates/", views.set_rate),
    path("rates/cancel/", views.cancel_rate),
    path("leave/", views.set_quotas),
]

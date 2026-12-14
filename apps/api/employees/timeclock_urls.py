from django.urls import path

from accounts.views import csrf
from employees import timeclock_views as views

urlpatterns = [
    path("csrf/", csrf, name="timeclock-csrf"),
    path("activate/", views.activate, name="timeclock-activate"),
    path("activate/check/", views.activate_check, name="timeclock-activate-check"),
    path("login/", views.login, name="timeclock-login"),
    path("logout/", views.logout, name="timeclock-logout"),
    path("me/", views.me, name="timeclock-me"),
]

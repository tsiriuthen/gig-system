from django.urls import path

from accounts.views import csrf
from stations import device as views

urlpatterns = [
    path("csrf/", csrf, name="station-csrf"),
    path("register/", views.register, name="station-register"),
    path("me/", views.me, name="station-me"),
    path("qr/", views.qr, name="station-qr"),
]

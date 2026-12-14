from django.urls import path

from employees import views

urlpatterns = [
    path("positions/", views.positions, name="backoffice-positions"),
    path("rate/", views.rate, name="backoffice-rate"),
]

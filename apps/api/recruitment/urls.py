from django.urls import path

from recruitment import views

urlpatterns = [
    path("sites/", views.sites, name="recruit-sites"),
    path("address/", views.address, name="recruit-address"),
    path("applications/", views.applications, name="recruit-applications"),
]

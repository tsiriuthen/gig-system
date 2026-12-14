from django.urls import path

from stations import backoffice as views

urlpatterns = [
    path("", views.stations, name="backoffice-stations"),
    path("<int:pk>/", views.station, name="backoffice-station"),
    path("<int:pk>/code/", views.new_code, name="backoffice-station-code"),
    path("<int:pk>/revoke/", views.revoke, name="backoffice-station-revoke"),
]

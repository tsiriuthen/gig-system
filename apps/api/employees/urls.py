from django.urls import path

from employees import backoffice, views

urlpatterns = [
    path("positions/", views.positions, name="backoffice-positions"),
    path("rate/", views.rate, name="backoffice-rate"),
    path("employees/", backoffice.employees, name="backoffice-employees"),
    path("employees/summary/", backoffice.summary, name="backoffice-employees-summary"),
    path("employees/<str:code>/", backoffice.employee, name="backoffice-employee"),
    path("employees/<str:code>/<slug:name>/", backoffice.action, name="backoffice-employee-action"),
]

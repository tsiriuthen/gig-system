"""Mounted at /api/backoffice/payroll/."""

from django.urls import path

from attendance import payroll as views

urlpatterns = [
    path("", views.pay_list),
    path("summary/", views.summary),
    path("approve/", views.approve),
    path("revoke/", views.revoke),
]

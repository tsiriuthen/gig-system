from django.urls import path

from recruitment import backoffice as views

urlpatterns = [
    path("", views.applications, name="backoffice-applications"),
    path("summary/", views.summary, name="backoffice-applications-summary"),
    path("options/", views.options, name="backoffice-applications-options"),
    path("<int:pk>/", views.application, name="backoffice-application"),
    path("<int:pk>/send/", views.send, name="backoffice-application-send"),
    path("<int:pk>/recall/", views.recall, name="backoffice-application-recall"),
    path("<int:pk>/return/", views.send_back, name="backoffice-application-return"),
    path("<int:pk>/reject/", views.reject, name="backoffice-application-reject"),
    path("<int:pk>/approve/", views.approve, name="backoffice-application-approve"),
    path("<int:pk>/resend-pin-email/", views.resend_pin_email, name="backoffice-application-resend-pin-email"),
]

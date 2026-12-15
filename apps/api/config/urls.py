from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("core.urls")),
    path("api/recruit/", include("recruitment.urls")),
    path("api/backoffice/auth/", include("accounts.urls")),
    path("api/backoffice/applications/", include("recruitment.backoffice_urls")),
    path("api/backoffice/", include("employees.urls")),
    path("api/timeclock/auth/", include("employees.timeclock_urls")),
    path("api/backoffice/stations/", include("stations.backoffice_urls")),
    path("api/timeclock/station/", include("stations.device_urls")),
    path("api/timeclock/station/", include("attendance.station_urls")),
    path("api/timeclock/clock/", include("attendance.urls")),
    path("api/backoffice/offsite/", include("attendance.backoffice_urls")),
    path("api/backoffice/time-entries/", include("attendance.entries_urls")),
    path("api/backoffice/sites/", include("recruitment.sites_urls")),
    path("api/backoffice/settings/", include("employees.master_urls")),
    path("api/backoffice/payroll/", include("attendance.payroll_urls")),
    path("api/backoffice/reports/", include("attendance.reports_urls")),
    path("api/backoffice/dashboard/", include("attendance.dashboard_urls")),
]

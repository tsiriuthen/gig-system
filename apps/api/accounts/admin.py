from django.contrib import admin

from accounts.models import StaffProfile


@admin.register(StaffProfile)
class StaffProfileAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "role", "locked_until"]
    list_filter = ["role"]
    filter_horizontal = ["sites"]
    raw_id_fields = ["user"]

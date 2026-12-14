from django.contrib import admin

from employees.models import Employee, HourlyRate, Position


@admin.register(Position)
class PositionAdmin(admin.ModelAdmin):
    list_display = ["name", "code", "is_active"]


@admin.register(HourlyRate)
class HourlyRateAdmin(admin.ModelAdmin):
    list_display = ["site", "position", "rate", "effective_from"]
    list_filter = ["site", "position"]


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = ["code", "first_name", "last_name", "site", "position", "type", "hold", "pin_set_at"]
    search_fields = ["code", "first_name", "last_name", "phone"]
    raw_id_fields = ["application"]

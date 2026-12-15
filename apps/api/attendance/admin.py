from django.contrib import admin

from attendance.models import Break, ClockEvent, EntryChange, OffsiteRequest, TimeEntry


class BreakInline(admin.TabularInline):
    model = Break
    extra = 0


class EntryChangeInline(admin.TabularInline):
    model = EntryChange
    extra = 0
    readonly_fields = ("at", "by", "text", "reason")


@admin.register(TimeEntry)
class TimeEntryAdmin(admin.ModelAdmin):
    list_display = ("employee", "site", "work_date", "clock_in_at", "clock_out_at", "status", "flags")
    list_filter = ("status", "site", "clock_in_method")
    search_fields = ("employee__code", "employee__first_name", "employee__last_name")
    date_hierarchy = "work_date"
    inlines = [BreakInline, EntryChangeInline]


@admin.register(ClockEvent)
class ClockEventAdmin(admin.ModelAdmin):
    list_display = ("at", "employee", "site", "action", "via", "late")
    list_filter = ("action", "via", "site")


@admin.register(OffsiteRequest)
class OffsiteRequestAdmin(admin.ModelAdmin):
    list_display = ("at", "employee", "site", "action", "status", "decided_by")
    list_filter = ("status", "action", "site")

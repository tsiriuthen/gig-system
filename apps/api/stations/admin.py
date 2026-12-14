from django.contrib import admin

from stations.models import Station


@admin.register(Station)
class StationAdmin(admin.ModelAdmin):
    list_display = ["name", "site", "registered_at", "last_seen_at", "revoked_at"]
    list_filter = ["site"]
    readonly_fields = ["code_hash", "device_token_hash"]

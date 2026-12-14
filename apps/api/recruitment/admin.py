from django.contrib import admin

from recruitment.models import Application, District, Province, Site, Subdistrict


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ["application_no", "first_name", "last_name", "phone", "status", "created_at"]
    list_filter = ["status", "sites"]
    search_fields = ["application_no", "first_name", "last_name", "phone", "email"]
    filter_horizontal = ["sites"]
    raw_id_fields = ["subdistrict"]


@admin.register(Site)
class SiteAdmin(admin.ModelAdmin):
    list_display = ["name", "area", "is_hiring"]
    list_filter = ["is_hiring"]


admin.site.register(Province)
admin.site.register(District)
admin.site.register(Subdistrict)

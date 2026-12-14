from django.conf import settings
from django.db import models
from django.db.models import Q


class Station(models.Model):
    """A site's computer that shows the clock-in QR (backoffice/stations.md).

    It starts as a setup code HR makes in backoffice, and becomes a device once someone enters
    the code at timeclock /station/setup. Only hashes of the code and the device token are kept.
    """

    site = models.ForeignKey("recruitment.Site", on_delete=models.PROTECT, related_name="stations")
    name = models.CharField(max_length=40)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")

    # The setup code: 24 hours, once. Cleared when used; a new code replaces the old one.
    code_hash = models.CharField(max_length=64, null=True, blank=True, unique=True)
    code_expires_at = models.DateTimeField(null=True, blank=True)

    registered_at = models.DateTimeField(null=True, blank=True)
    # The registered browser's cookie.
    device_token_hash = models.CharField(max_length=64, null=True, blank=True, unique=True)
    last_seen_at = models.DateTimeField(null=True, blank=True)

    revoked_at = models.DateTimeField(null=True, blank=True)
    revoked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )

    class Meta:
        ordering = ["site__name", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["site", "name"], condition=Q(revoked_at__isnull=True), name="station_name_unique_per_site"
            ),
        ]

    def __str__(self):
        return f"{self.site.name} · {self.name}"

from django.db import models
from django.db.models import Q


class Position(models.Model):
    """ตำแหน่งงาน in Master. Switched off instead of deleted (R16-Q2)."""

    code = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True, help_text="Off: not offered for new hires")

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.name


class HourlyRate(models.Model):
    """Hourly wage for a site and position from a day on. Later rows take over (R16-Q3)."""

    site = models.ForeignKey("recruitment.Site", on_delete=models.PROTECT, related_name="rates")
    position = models.ForeignKey(Position, on_delete=models.PROTECT, related_name="rates")
    rate = models.DecimalField(max_digits=8, decimal_places=2)
    effective_from = models.DateField()

    class Meta:
        ordering = ["site", "position", "effective_from"]
        constraints = [
            models.UniqueConstraint(fields=["site", "position", "effective_from"], name="one_rate_per_day"),
        ]

    def __str__(self):
        return f"{self.site} {self.position} {self.rate} from {self.effective_from}"

    @classmethod
    def on(cls, site, position, day):
        """The rate in effect on `day`, or None when none has been set yet."""
        return cls.objects.filter(site=site, position=position, effective_from__lte=day).order_by("-effective_from").first()


class EmployeeCodeSequence(models.Model):
    """Last number used in employee codes (EMP-0001, ...). One row."""

    last = models.PositiveIntegerField(default=0)


class Employee(models.Model):
    """A temporary employee, created when a site manager approves an application (B3)."""

    code = models.CharField(max_length=20, unique=True)
    application = models.OneToOneField(
        "recruitment.Application", on_delete=models.PROTECT, null=True, blank=True, related_name="employee"
    )
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    nickname = models.CharField(max_length=50, blank=True)
    phone = models.CharField(max_length=10, unique=True)
    email = models.EmailField()

    site = models.ForeignKey("recruitment.Site", on_delete=models.PROTECT, related_name="employees")
    position = models.ForeignKey(Position, on_delete=models.PROTECT, related_name="employees")
    start_date = models.DateField()
    end_date = models.DateField()
    # Locked on the day the manager approved, for the whole employment (R3-Q3).
    hourly_rate = models.DecimalField(max_digits=8, decimal_places=2)

    # Hashed like a password. Empty until the employee sets it from the emailed link.
    pin_hash = models.CharField(max_length=128, blank=True)
    pin_set_at = models.DateTimeField(null=True, blank=True)
    failed_logins = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    # Signed in to timeclock: DRF checks this on request.user.
    is_authenticated = True

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return f"{self.code} {self.first_name} {self.last_name}"

    @property
    def name(self):
        return f"{self.first_name} {self.last_name}"


class PinSetupToken(models.Model):
    """A link to set the timeclock PIN. Single use, expires after 72 hours (timeclock/auth.md).

    Only a hash of the token is stored, so a database leak does not hand out working links.
    """

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="pin_tokens")
    token_hash = models.CharField(max_length=64, unique=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    # A newer link replaces this one.
    revoked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    email_sent_at = models.DateTimeField(null=True, blank=True)
    email_error = models.CharField(max_length=500, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["employee"],
                condition=Q(used_at__isnull=True, revoked_at__isnull=True),
                name="one_open_pin_token_per_employee",
            ),
        ]


class EmployeeSession(models.Model):
    """A timeclock sign-in on one device. The cookie holds a random token; only its hash is kept.

    Kept apart from Django's sessions so a backoffice sign-out on the same browser does not sign
    the employee out, and so setting a new PIN can end every device's sign-in.
    """

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="sessions")
    token_hash = models.CharField(max_length=64, unique=True)
    # "จดจำเครื่องนี้ไว้ 30 วัน": otherwise the cookie ends with the browser.
    remember = models.BooleanField(default=True)
    expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)
    last_seen_at = models.DateTimeField(auto_now=True)

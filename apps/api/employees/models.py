from django.conf import settings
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
    # Blank for rates loaded by seed_backoffice.
    set_by = models.ForeignKey("accounts.StaffProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    set_at = models.DateTimeField(null=True, blank=True)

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


class PositionChange(models.Model):
    """Who added, renamed or switched a position off (settings.md)."""

    position = models.ForeignKey(Position, on_delete=models.CASCADE, related_name="changes")
    at = models.DateTimeField()
    by = models.ForeignKey("accounts.StaffProfile", on_delete=models.SET_NULL, null=True, related_name="+")
    text = models.CharField(max_length=200)

    class Meta:
        ordering = ["at", "id"]


class LeaveQuota(models.Model):
    """Days a year for permanent staff, every site (R10-Q6). One row; without it the legal minimums apply."""

    sick = models.PositiveSmallIntegerField(default=30)
    personal = models.PositiveSmallIntegerField(default=3)
    vacation = models.PositiveSmallIntegerField(default=6)
    updated_at = models.DateTimeField(null=True, blank=True)
    updated_by = models.ForeignKey("accounts.StaffProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")


class EmployeeCodeSequence(models.Model):
    """Last number used in employee codes (EMP-0001, ...). One row."""

    last = models.PositiveIntegerField(default=0)


class Employee(models.Model):
    """Someone who clocks in (backoffice/employees.md).

    Temporary staff come from an approved application and work in terms (`Term`); permanent
    staff are added by HR and have no term or wage here (A3, R5-Q3).
    """

    class Type(models.TextChoices):
        TEMP = "temp", "ชั่วคราว"
        PERMANENT = "permanent", "ประจำ"

    class Hold(models.TextChoices):
        SUSPENDED = "suspended", "พักงาน"
        TERMINATED = "terminated", "เลิกจ้าง"

    code = models.CharField(max_length=20, unique=True)
    application = models.OneToOneField(
        "recruitment.Application", on_delete=models.PROTECT, null=True, blank=True, related_name="employee"
    )
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    nickname = models.CharField(max_length=50, blank=True)
    phone = models.CharField(max_length=10, unique=True)
    email = models.EmailField()

    type = models.CharField(max_length=10, choices=Type.choices, default=Type.TEMP)
    # Where they work now: the latest term's, or what HR set for permanent staff.
    site = models.ForeignKey("recruitment.Site", on_delete=models.PROTECT, related_name="employees")
    position = models.ForeignKey(Position, on_delete=models.PROTECT, related_name="employees")
    # Permanent staff: the day they were added, for a full year before holiday leave.
    start_date = models.DateField()

    # Set by HR; without it the term dates decide the status.
    hold = models.CharField(max_length=10, choices=Hold.choices, blank=True)
    hold_reason = models.CharField(max_length=500, blank=True)
    hold_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+")
    hold_at = models.DateField(null=True, blank=True)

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


class Day(models.TextChoices):
    MON = "mon", "จ."
    TUE = "tue", "อ."
    WED = "wed", "พ."
    THU = "thu", "พฤ."
    FRI = "fri", "ศ."
    SAT = "sat", "ส."
    SUN = "sun", "อา."


DAYS = [d.value for d in Day]


class Shift(models.Model):
    """The employee's working days and hours from a day on; a later row takes over (C1, R5-Q1).

    The same hours every working day. `end` may be "24:00", and an end at or before the start
    runs past midnight. A change takes effect the next day, so the old row still decides today.
    """

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="shifts")
    days = models.JSONField(help_text='Day codes, e.g. ["mon", "fri"]')
    start = models.CharField(max_length=5, help_text="HH:MM")
    end = models.CharField(max_length=5, help_text="HH:MM; 24:00 is midnight at the end of the day")
    effective_from = models.DateField()

    class Meta:
        ordering = ["employee", "effective_from", "id"]


class Term(models.Model):
    """One stretch of a temporary employee's work, with the wage locked when it was approved (R3-Q3)."""

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="terms")
    site = models.ForeignKey("recruitment.Site", on_delete=models.PROTECT, related_name="+")
    position = models.ForeignKey(Position, on_delete=models.PROTECT, related_name="+")
    start = models.DateField()
    end = models.DateField()
    rate = models.DecimalField(max_digits=8, decimal_places=2)
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+")
    approved_at = models.DateField()

    class Meta:
        ordering = ["employee", "start"]


class TermRequest(models.Model):
    """HR asks the site's manager to extend a term or hire again; nothing changes until approved (R5-Q2)."""

    class Kind(models.TextChoices):
        EXTEND = "extend", "ขยายช่วงจ้าง"
        REHIRE = "rehire", "จ้างซ้ำ"

    class Status(models.TextChoices):
        PENDING = "pending", "รออนุมัติ"
        APPROVED = "approved", "อนุมัติ"
        DECLINED = "declined", "ไม่อนุมัติ"
        CANCELLED = "cancelled", "ยกเลิก"

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="requests")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    site = models.ForeignKey("recruitment.Site", on_delete=models.PROTECT, related_name="+")
    position = models.ForeignKey(Position, on_delete=models.PROTECT, related_name="+")
    start = models.DateField()
    end = models.DateField()
    note = models.CharField(max_length=500, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    at = models.DateField()
    decided_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+")
    decided_at = models.DateField(null=True, blank=True)
    reason = models.CharField(max_length=500, blank=True)

    class Meta:
        ordering = ["employee", "id"]
        constraints = [
            models.UniqueConstraint(fields=["employee"], condition=Q(status="pending"), name="one_pending_request_per_employee"),
        ]


class Leave(models.Model):
    """Whole days off, recorded by HR or the site's manager; no approval step (R10-Q5)."""

    class Type(models.TextChoices):
        SICK = "sick", "ลาป่วย"
        PERSONAL = "personal", "ลากิจ"
        VACATION = "vacation", "พักร้อน"

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="leaves")
    type = models.CharField(max_length=10, choices=Type.choices)
    start = models.DateField()
    end = models.DateField()
    note = models.CharField(max_length=500, blank=True)
    by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    at = models.DateField()

    class Meta:
        ordering = ["employee", "start"]


class EmployeeEvent(models.Model):
    """Who did what to an employee, shown as their history (overview)."""

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="events")
    at = models.DateTimeField(auto_now_add=True)
    by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+")
    text = models.CharField(max_length=500)

    class Meta:
        ordering = ["employee", "at", "id"]

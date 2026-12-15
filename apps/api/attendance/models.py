"""Clock in and out (timeclock/clock-in-out.md, backoffice/time-entries.md)."""

from django.db import models


class TimeEntry(models.Model):
    """One clock-in at one site, until the clock-out."""

    class Status(models.TextChoices):
        OPEN = "open", "Working"
        NORMAL = "normal", "Normal"
        PENDING = "pending_approval", "Waiting for approval"
        REJECTED = "rejected", "Rejected"
        AUTO_CLOSED = "auto_closed", "Closed by the system"
        EDITED = "edited", "Edited in backoffice"

    class Method(models.TextChoices):
        QR = "station_qr", "Scanned the station QR"
        CODE = "station_code", "Code and PIN at the station"
        OFFSITE = "offsite", "Offsite request"
        SWITCH = "site_switch", "Scanned at another site"
        BACKOFFICE = "backoffice", "Set in backoffice"

    class Flag(models.TextChoices):
        LATE = "late"
        SITE_SWITCH = "site_switch_without_clock_out"
        NO_SHIFT = "no_shift"

    employee = models.ForeignKey("employees.Employee", on_delete=models.PROTECT, related_name="entries")
    site = models.ForeignKey("recruitment.Site", on_delete=models.PROTECT, related_name="+")
    # The Bangkok day of the shift; a shift past midnight keeps the day it started.
    work_date = models.DateField()
    # The shift that day, as it was ("HH:MM"); blank when there was none.
    shift_start = models.CharField(max_length=5, blank=True)
    shift_end = models.CharField(max_length=5, blank=True)
    clock_in_at = models.DateTimeField()
    clock_in_method = models.CharField(max_length=20, choices=Method.choices)
    clock_in_station = models.ForeignKey("stations.Station", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    clock_out_at = models.DateTimeField(null=True, blank=True)
    clock_out_method = models.CharField(max_length=20, choices=Method.choices, blank=True)
    clock_out_station = models.ForeignKey("stations.Station", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    # Still open after this, the system closes it (4 hours after the shift ends).
    close_by = models.DateTimeField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN)
    flags = models.JSONField(default=list, blank=True)
    late_minutes = models.PositiveIntegerField(null=True, blank=True)
    decided_by = models.ForeignKey("accounts.StaffProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    decided_at = models.DateTimeField(null=True, blank=True)
    decision_note = models.CharField(max_length=300, blank=True)
    # The times as clocked, kept from the first adjustment on (reports.md: actual vs adjusted).
    original_in_at = models.DateTimeField(null=True, blank=True)
    original_out_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-clock_in_at"]
        indexes = [
            models.Index(fields=["employee", "work_date"]),
            models.Index(fields=["status", "close_by"]),
        ]
        verbose_name_plural = "time entries"

    def __str__(self):
        return f"{self.employee.code} {self.site.code} {self.work_date}"


class Break(models.Model):
    entry = models.ForeignKey(TimeEntry, on_delete=models.CASCADE, related_name="breaks")
    start_at = models.DateTimeField()
    end_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["start_at"]


class ClockEvent(models.Model):
    """Each clock-in, clock-out and break: the station's live feed, and the double-scan check."""

    class Action(models.TextChoices):
        CLOCK_IN = "clock_in"
        CLOCK_OUT = "clock_out"
        BREAK_START = "break_start"
        BREAK_END = "break_end"

    class Via(models.TextChoices):
        QR = "qr"
        CODE = "code"
        PHONE = "phone"

    employee = models.ForeignKey("employees.Employee", on_delete=models.CASCADE, related_name="+")
    entry = models.ForeignKey(TimeEntry, on_delete=models.CASCADE, related_name="events")
    site = models.ForeignKey("recruitment.Site", on_delete=models.CASCADE, related_name="+")
    station = models.ForeignKey("stations.Station", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    action = models.CharField(max_length=20, choices=Action.choices)
    via = models.CharField(max_length=10, choices=Via.choices)
    at = models.DateTimeField()
    late = models.BooleanField(default=False)

    class Meta:
        ordering = ["-at", "-id"]
        indexes = [models.Index(fields=["site", "at"]), models.Index(fields=["employee", "at"])]


class OffsiteRequest(models.Model):
    """Clocking in or out away from the site, for a site manager or HR to decide
    (backoffice/offsite-approvals.md). The time entry counts only once every request on it is approved."""

    class Action(models.TextChoices):
        IN = "in", "Clock in"
        OUT = "out", "Clock out"

    class Status(models.TextChoices):
        PENDING = "pending", "Waiting"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    employee = models.ForeignKey("employees.Employee", on_delete=models.PROTECT, related_name="offsite_requests")
    entry = models.ForeignKey(TimeEntry, on_delete=models.CASCADE, related_name="offsite_requests")
    site = models.ForeignKey("recruitment.Site", on_delete=models.PROTECT, related_name="+")
    action = models.CharField(max_length=3, choices=Action.choices)
    at = models.DateTimeField()
    lat = models.FloatField(null=True, blank=True)
    lng = models.FloatField(null=True, blank=True)
    accuracy = models.PositiveIntegerField(null=True, blank=True, help_text="Metres")
    reason = models.CharField(max_length=300)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    decided_by = models.ForeignKey("accounts.StaffProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    decided_at = models.DateTimeField(null=True, blank=True)
    decision_note = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["at"]
        indexes = [models.Index(fields=["status", "site"])]

    @property
    def number(self) -> str:
        """"OS-2569-0087": Buddhist year of the request, then the running number."""
        from recruitment.services import BANGKOK
        return f"OS-{self.at.astimezone(BANGKOK).year + 543}-{self.pk:04d}"


class EntryChange(models.Model):
    """Who adjusted, confirmed or decided an entry in backoffice, and why (time-entries.md)."""

    entry = models.ForeignKey(TimeEntry, on_delete=models.CASCADE, related_name="changes")
    at = models.DateTimeField()
    by = models.ForeignKey("accounts.StaffProfile", on_delete=models.PROTECT, related_name="+")
    text = models.CharField(max_length=200)
    reason = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["-at", "-id"]


class PayApproval(models.Model):
    """One temporary employee's pay for one month, approved: one document (backoffice/payroll.md).

    Hours, wage and the daily lines are kept as approved, so the document never changes. While it
    stands, that person's entries in that month are locked. An admin may revoke it with a reason;
    approving again gives a new number.
    """

    employee = models.ForeignKey("employees.Employee", on_delete=models.PROTECT, related_name="pay_approvals")
    month = models.CharField(max_length=7, help_text="YYYY-MM")
    doc_no = models.CharField(max_length=20, unique=True)
    site = models.ForeignKey("recruitment.Site", on_delete=models.PROTECT, related_name="+")
    position = models.ForeignKey("employees.Position", on_delete=models.PROTECT, related_name="+")
    minutes = models.PositiveIntegerField()
    wage = models.DecimalField(max_digits=10, decimal_places=2)
    ends_on = models.DateField()
    lines = models.JSONField(default=list)
    at = models.DateTimeField()
    by = models.ForeignKey("accounts.StaffProfile", on_delete=models.PROTECT, related_name="+")
    revoked_at = models.DateTimeField(null=True, blank=True)
    revoked_by = models.ForeignKey("accounts.StaffProfile", on_delete=models.PROTECT, null=True, blank=True, related_name="+")
    revoke_reason = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["month", "doc_no"]
        constraints = [
            models.UniqueConstraint(
                fields=["employee", "month"], condition=models.Q(revoked_at__isnull=True), name="one_pay_approval_per_month",
            ),
        ]

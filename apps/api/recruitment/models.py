from datetime import time

from django.db import models
from django.db.models import Q


class Province(models.Model):
    """จังหวัด. `code` is the 2-digit Department of Provincial Administration code."""

    code = models.CharField(max_length=2, primary_key=True)
    name = models.CharField(max_length=100)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.name


class District(models.Model):
    """อำเภอ, or เขต in Bangkok. 4-digit code."""

    code = models.CharField(max_length=4, primary_key=True)
    province = models.ForeignKey(Province, on_delete=models.PROTECT, related_name="districts")
    name = models.CharField(max_length=100)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.name


class Subdistrict(models.Model):
    """ตำบล, or แขวง in Bangkok. 6-digit code."""

    code = models.CharField(max_length=6, primary_key=True)
    district = models.ForeignKey(District, on_delete=models.PROTECT, related_name="subdistricts")
    name = models.CharField(max_length=100)
    zipcode = models.CharField(max_length=5)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.name


def all_days():
    return ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]


class Site(models.Model):
    """A place applicants can choose to work at. Only sites with `is_hiring` are offered."""

    code = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=100)
    # The address shown in backoffice; applicants see it under the site name.
    area = models.CharField(max_length=200, blank=True, help_text="Address or district and province, e.g. ปทุมวัน กรุงเทพฯ")
    is_hiring = models.BooleanField(default=True)
    # Opening hours (backoffice/sites.md). A closing time earlier than opening runs past midnight.
    # Used to tell a station that is off at night from one that went down while the site is open.
    open_days = models.JSONField(default=all_days, help_text="Day codes, e.g. [\"mon\", \"sat\"]")
    opens_at = models.TimeField(default=time(10, 0))
    closes_at = models.TimeField(default=time(22, 0))
    # Clocking in more than this many minutes after the shift starts counts as late (R7-Q2).
    late_after_minutes = models.PositiveSmallIntegerField(default=15)
    # Where the site is, to show how far an offsite request was sent from (R6-Q2).
    lat = models.FloatField(null=True, blank=True)
    lng = models.FloatField(null=True, blank=True)
    # A closed site takes no applicants or hires and its stations are revoked (R12-Q3).
    closed_at = models.DateTimeField(null=True, blank=True)
    closed_by = models.ForeignKey("accounts.StaffProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.name


class SiteChange(models.Model):
    """Who changed a site in backoffice, and what (sites.md)."""

    site = models.ForeignKey(Site, on_delete=models.CASCADE, related_name="changes")
    at = models.DateTimeField()
    by = models.ForeignKey("accounts.StaffProfile", on_delete=models.PROTECT, related_name="+")
    text = models.CharField(max_length=300)

    class Meta:
        ordering = ["at", "id"]


class Day(models.TextChoices):
    MON = "mon", "จ."
    TUE = "tue", "อ."
    WED = "wed", "พ."
    THU = "thu", "พฤ."
    FRI = "fri", "ศ."
    SAT = "sat", "ส."
    SUN = "sun", "อา."


class TimeSlot(models.TextChoices):
    MORNING = "morning", "เช้า 06:00–12:00"
    AFTERNOON = "afternoon", "บ่าย 12:00–17:00"
    EVENING = "evening", "เย็น 17:00–22:00"
    NIGHT = "night", "กลางคืน 22:00–06:00"


class ApplicationSequence(models.Model):
    """Last application number used in each Buddhist-era year, so numbers run 00001, 00002, ..."""

    year = models.PositiveIntegerField(primary_key=True)
    last = models.PositiveIntegerField(default=0)


class Application(models.Model):
    class Status(models.TextChoices):
        # See docs/requirements/backoffice/applicants.md
        REVIEWING = "reviewing", "กำลังพิจารณา"
        AWAITING_APPROVAL = "awaiting_approval", "รอผู้บริหารอนุมัติ"
        HIRED = "hired", "รับ"
        REJECTED = "rejected", "ไม่รับ"

    # Waiting for someone: HR (reviewing) or the site manager (awaiting approval).
    OPEN = [Status.REVIEWING, Status.AWAITING_APPROVAL]

    application_no = models.CharField(max_length=20, unique=True, help_text="RC-<พ.ศ.>-<running 5 digits>")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.REVIEWING)
    # When the application reached its current status: how long it has been waiting.
    status_changed_at = models.DateTimeField()

    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    nickname = models.CharField(max_length=50, blank=True)
    birth_date = models.DateField()
    id_card = models.CharField(max_length=13)
    race = models.CharField(max_length=50)
    nationality = models.CharField(max_length=50)
    # Sensitive personal data under PDPA section 26: collected only with the consent below.
    religion = models.CharField(max_length=50)
    phone = models.CharField(max_length=10, db_index=True)
    email = models.EmailField()

    address_line1 = models.CharField(max_length=120)
    address_line2 = models.CharField(max_length=120, blank=True)
    subdistrict = models.ForeignKey(Subdistrict, on_delete=models.PROTECT, related_name="+")
    # Usually the subdistrict's postcode, but editable: a few subdistricts span two.
    zipcode = models.CharField(max_length=5)

    has_vehicle = models.BooleanField(null=True, help_text="Empty when the applicant did not answer")
    vehicle = models.CharField(max_length=100, blank=True)

    sites = models.ManyToManyField(Site, related_name="applications")
    days = models.JSONField(help_text="Day codes, e.g. [\"mon\", \"sat\"]")
    time_slots = models.JSONField(help_text="Time slot codes, e.g. [\"morning\"]")
    experience = models.TextField(max_length=500, blank=True)

    consented_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    # Employment HR fills in before sending to the site manager (B1). Kept when sent back.
    employment_site = models.ForeignKey(Site, on_delete=models.PROTECT, null=True, blank=True, related_name="+")
    employment_start = models.DateField(null=True, blank=True)
    employment_end = models.DateField(null=True, blank=True)
    employment_position = models.ForeignKey(
        "employees.Position", on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )
    employment_note = models.TextField(max_length=500, blank=True)

    # Set when a site manager sent it back to HR (R4-Q1); cleared when HR sends it again.
    returned_reason = models.TextField(max_length=500, blank=True)
    returned_by = models.ForeignKey(
        "accounts.StaffProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    returned_at = models.DateTimeField(null=True, blank=True)
    reject_reason = models.TextField(max_length=500, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            # One application waiting for review per phone (register.md acceptance criteria).
            models.UniqueConstraint(
                fields=["phone"],
                condition=Q(status__in=["reviewing", "awaiting_approval"]),
                name="one_open_application_per_phone",
            ),
        ]

    def __str__(self):
        return f"{self.application_no} {self.first_name} {self.last_name}"


class ApplicationEvent(models.Model):
    """One line of an application's history: who did what, when (overview: keep every change)."""

    class Kind(models.TextChoices):
        SUBMITTED = "submitted"
        SENT = "sent"
        RECALLED = "recalled"
        RETURNED = "returned"
        REJECTED = "rejected"
        APPROVED = "approved"
        PIN_EMAIL = "pin_email"

    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="events")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    # None for the applicant themself, or the system.
    actor = models.ForeignKey("accounts.StaffProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    # The site it was sent to, approved for or returned from: what a site manager may see.
    site = models.ForeignKey(Site, on_delete=models.PROTECT, null=True, blank=True, related_name="+")
    text = models.CharField(max_length=600)
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["at", "id"]

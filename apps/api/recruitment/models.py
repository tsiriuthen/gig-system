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


class Site(models.Model):
    """A place applicants can choose to work at. Only sites with `is_hiring` are offered."""

    code = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=100)
    area = models.CharField(max_length=200, help_text="District and province, e.g. ปทุมวัน กรุงเทพฯ")
    is_hiring = models.BooleanField(default=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.name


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
        PENDING = "pending", "รอพิจารณา"
        REJECTED = "rejected", "ไม่ผ่าน"
        HIRED = "hired", "รับเข้าทำงาน"

    application_no = models.CharField(max_length=20, unique=True, help_text="RC-<พ.ศ.>-<running 5 digits>")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)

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

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            # One application waiting for review per phone (register.md acceptance criteria).
            models.UniqueConstraint(
                fields=["phone"],
                condition=Q(status="pending"),
                name="one_pending_application_per_phone",
            ),
        ]

    def __str__(self):
        return f"{self.application_no} {self.first_name} {self.last_name}"

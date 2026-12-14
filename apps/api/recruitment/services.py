from datetime import date
from zoneinfo import ZoneInfo

from django.db import IntegrityError, transaction
from django.utils import timezone

from recruitment.models import Application, ApplicationSequence

BANGKOK = ZoneInfo("Asia/Bangkok")
BUDDHIST_ERA_OFFSET = 543


class ApplicationRejected(Exception):
    """The phone cannot send an application now. `code` tells the form which message to show."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


DUPLICATE_PENDING = "duplicate_pending"
ALREADY_EMPLOYEE = "already_employee"


def bangkok_today() -> date:
    return timezone.localtime(timezone.now(), BANGKOK).date()


def check_phone(phone: str) -> None:
    # Until there is an Employee model, a hired application is what makes someone an employee.
    if Application.objects.filter(phone=phone, status=Application.Status.HIRED).exists():
        raise ApplicationRejected(ALREADY_EMPLOYEE)
    if Application.objects.filter(phone=phone, status=Application.Status.PENDING).exists():
        raise ApplicationRejected(DUPLICATE_PENDING)


def next_application_no() -> str:
    """RC-<Buddhist year>-<5-digit number that restarts each year>. Call inside a transaction."""
    year = bangkok_today().year + BUDDHIST_ERA_OFFSET
    ApplicationSequence.objects.get_or_create(year=year)
    seq = ApplicationSequence.objects.select_for_update().get(year=year)
    seq.last += 1
    seq.save(update_fields=["last"])
    return f"RC-{year}-{seq.last:05d}"


def submit_application(data: dict) -> Application:
    check_phone(data["phone"])
    fields = {
        name: data[name]
        for name in (
            "first_name", "last_name", "nickname", "birth_date", "id_card", "race", "nationality",
            "religion", "phone", "email", "address_line1", "address_line2", "subdistrict", "zipcode",
            "has_vehicle", "vehicle", "days", "time_slots", "experience",
        )
    }
    try:
        with transaction.atomic():
            application = Application.objects.create(
                application_no=next_application_no(),
                consented_at=timezone.now(),
                **fields,
            )
            application.sites.set(data["site_ids"])
    except IntegrityError:
        # Another request for the same phone got in first (one pending application per phone).
        check_phone(data["phone"])
        raise
    return application

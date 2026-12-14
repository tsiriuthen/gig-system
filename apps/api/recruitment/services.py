from datetime import date
from zoneinfo import ZoneInfo

from django.db import IntegrityError, transaction
from django.utils import timezone

from recruitment.models import Application, ApplicationEvent, ApplicationSequence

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
    from employees.models import Employee

    if Employee.objects.filter(phone=phone).exists():
        raise ApplicationRejected(ALREADY_EMPLOYEE)
    if Application.objects.filter(phone=phone, status__in=Application.OPEN).exists():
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
            now = timezone.now()
            application = Application.objects.create(
                application_no=next_application_no(),
                consented_at=now,
                status_changed_at=now,
                **fields,
            )
            application.sites.set(data["site_ids"])
            ApplicationEvent.objects.create(application=application, kind=ApplicationEvent.Kind.SUBMITTED, text="สมัครผ่าน Recruit")
    except IntegrityError:
        # Another request for the same phone got in first (one open application per phone).
        check_phone(data["phone"])
        raise
    return application

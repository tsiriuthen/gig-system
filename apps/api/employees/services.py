import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from employees.models import Employee, EmployeeCodeSequence, PinSetupToken

PIN_LINK_HOURS = 72


def next_employee_code() -> str:
    """EMP-0001, EMP-0002, ... Call inside a transaction. Skips codes a backoffice account
    already has: staff codes are employee codes too, and the same code must mean one person
    (an offsite request is "their own" by code, R1-Q6)."""
    from accounts.models import StaffProfile

    seq, _ = EmployeeCodeSequence.objects.select_for_update().get_or_create(pk=1)
    while True:
        seq.last += 1
        code = f"EMP-{seq.last:04d}"
        if not StaffProfile.objects.filter(code=code).exists() and not Employee.objects.filter(code=code).exists():
            break
    seq.save(update_fields=["last"])
    return code


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def masked_phone(phone: str) -> str:
    return f"{phone[:3]}-xxx-{phone[-4:]}"


@transaction.atomic
def issue_pin_link(employee) -> tuple[PinSetupToken, str]:
    """A new PIN setup link for the employee. Any earlier link stops working."""
    now = timezone.now()
    PinSetupToken.objects.filter(employee=employee, used_at__isnull=True, revoked_at__isnull=True).update(revoked_at=now)
    token = secrets.token_urlsafe(32)
    row = PinSetupToken.objects.create(
        employee=employee, token_hash=hash_token(token), expires_at=now + timedelta(hours=PIN_LINK_HOURS)
    )
    return row, token


def send_pin_email(employee, row: PinSetupToken, token: str) -> bool:
    """Email the PIN setup link. Returns False when sending failed; the error is kept on the row."""
    link = f"{settings.TIMECLOCK_URL}/activate?token={token}"
    try:
        send_mail(
            "ตั้ง PIN เพื่อเริ่มลงเวลาทำงาน",
            f"สวัสดีคุณ{employee.first_name}\n\n"
            f"คุณได้รับเข้าทำงานที่{employee.site.name} ตำแหน่ง{employee.position.name} "
            f"รหัสพนักงาน {employee.code}\n\n"
            f"กดลิงก์นี้เพื่อตั้ง PIN 6 หลัก แล้วใช้เบอร์ {masked_phone(employee.phone)} กับ PIN นี้ลงเวลาทำงาน "
            f"ลิงก์ใช้ได้ครั้งเดียวภายใน {PIN_LINK_HOURS} ชั่วโมง\n{link}",
            None,
            [employee.email],
        )
    except Exception as exc:  # noqa: BLE001 - any mail failure: keep the hire, let HR resend
        row.email_error = str(exc)[:500]
        row.save(update_fields=["email_error"])
        return False
    row.email_sent_at = timezone.now()
    row.email_error = ""
    row.save(update_fields=["email_sent_at", "email_error"])
    return True


def rate_info(site, position, day) -> dict:
    """The rate in effect on `day` and the next one an admin has set ahead (R16-Q3)."""
    from employees.models import HourlyRate

    current = HourlyRate.on(site, position, day)
    upcoming = (
        HourlyRate.objects.filter(site=site, position=position, effective_from__gt=day).order_by("effective_from").first()
    )
    as_dict = lambda r: r and {"rate": str(r.rate), "from": r.effective_from.isoformat()}  # noqa: E731
    return {"current": as_dict(current), "upcoming": as_dict(upcoming)}

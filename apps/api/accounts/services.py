import logging
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db.models import Q
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

MAX_FAILED_LOGINS = 5
LOCK_MINUTES = 15
# Show how many tries are left only once few remain (auth.md).
WARN_WHEN_LEFT = 3
PASSWORD_MIN_LENGTH = 10

User = get_user_model()


def find_user(email: str):
    return User.objects.select_related("staff").filter(email__iexact=email.strip(), staff__isnull=False).first()


def minutes_left(until) -> int:
    return max(1, -(-int((until - timezone.now()).total_seconds()) // 60))


def is_locked(profile) -> bool:
    return bool(profile.locked_until and profile.locked_until > timezone.now())


def record_failure(profile) -> int | None:
    """Count a wrong password. Returns tries left before the lock, or None once locked."""
    profile.failed_logins += 1
    if profile.failed_logins >= MAX_FAILED_LOGINS:
        profile.failed_logins = 0
        profile.locked_until = timezone.now() + timedelta(minutes=LOCK_MINUTES)
        profile.save(update_fields=["failed_logins", "locked_until"])
        return None
    profile.save(update_fields=["failed_logins"])
    return MAX_FAILED_LOGINS - profile.failed_logins


def clear_failures(profile) -> None:
    if profile.failed_logins or profile.locked_until:
        profile.failed_logins = 0
        profile.locked_until = None
        profile.save(update_fields=["failed_logins", "locked_until"])


def password_problems(password: str) -> list[str]:
    problems = []
    if len(password) < PASSWORD_MIN_LENGTH:
        problems.append(f"อย่างน้อย {PASSWORD_MIN_LENGTH} ตัวอักษร")
    if not any(c.isalpha() for c in password) or not any(c.isdigit() for c in password):
        problems.append("มีทั้งตัวอักษรและตัวเลข")
    return problems


def reset_token(user) -> str:
    return f"{urlsafe_base64_encode(force_bytes(user.pk))}.{default_token_generator.make_token(user)}"


def user_for_reset_token(token: str):
    """The user a reset link belongs to, or None when it is wrong, expired or already used.

    Django's token changes once the password changes, so a link works only once, and it
    expires after PASSWORD_RESET_TIMEOUT.
    """
    uid, _, key = token.partition(".")
    try:
        user = User.objects.get(pk=force_str(urlsafe_base64_decode(uid)), staff__isnull=False, is_active=True)
    except (User.DoesNotExist, ValueError, TypeError, OverflowError):
        return None
    return user if default_token_generator.check_token(user, key) else None


def send_reset_email(user) -> None:
    link = f"{settings.BACKOFFICE_URL}/reset-password?token={reset_token(user)}"
    minutes = settings.PASSWORD_RESET_TIMEOUT // 60
    send_mail(
        "ตั้งรหัสผ่านใหม่ Gig Backoffice",
        f"สวัสดีคุณ{user.get_full_name()}\n\n"
        f"กดลิงก์นี้เพื่อตั้งรหัสผ่านใหม่ ลิงก์ใช้ได้ครั้งเดียวภายใน {minutes} นาที\n{link}\n\n"
        "ถ้าคุณไม่ได้ขอตั้งรหัสผ่านใหม่ ไม่ต้องทำอะไร รหัสผ่านเดิมยังใช้ได้",
        None,
        [user.email],
    )


# --- Accounts made by an admin or HR (settings.md, sites.md) -----------------------------

log = logging.getLogger(__name__)


def email_taken(email: str) -> bool:
    return User.objects.filter(Q(username__iexact=email) | Q(email__iexact=email)).exists()


def log_change(profile, by, text: str) -> None:
    from accounts.models import AccountChange

    AccountChange.objects.create(profile=profile, at=timezone.now(), by=by, text=text)


def create_account(employee, role: str, by, text: str):
    """A login for a permanent employee with no password yet; call `invite` after the commit.
    The caller checks `email_taken` first."""
    from accounts.models import StaffProfile

    user = User(username=employee.email, email=employee.email, first_name=employee.first_name, last_name=employee.last_name)
    user.set_unusable_password()
    user.save()
    profile = StaffProfile.objects.create(user=user, code=employee.code, role=role)
    log_change(profile, by, text)
    return profile


def invite(profile) -> bool:
    """Emails the set-password link. A failure leaves the account; it can be sent again, or the
    person can use forgot password."""
    user = profile.user
    link = f"{settings.BACKOFFICE_URL}/reset-password?token={reset_token(user)}"
    minutes = settings.PASSWORD_RESET_TIMEOUT // 60
    try:
        send_mail(
            "ตั้งรหัสผ่าน Gig Backoffice",
            f"สวัสดีคุณ{user.get_full_name()}\n\n"
            f"คุณได้รับบัญชี Gig Backoffice แล้ว กดลิงก์นี้เพื่อตั้งรหัสผ่าน ลิงก์ใช้ได้ครั้งเดียวภายใน {minutes} นาที\n{link}\n\n"
            f"ถ้าลิงก์หมดอายุ ไปที่ {settings.BACKOFFICE_URL}/forgot-password แล้วใส่อีเมลนี้",
            None,
            [user.email],
        )
    except Exception:
        log.exception("Set-password email to account %s failed", profile.pk)
        return False
    profile.invited_at = timezone.now()
    profile.save(update_fields=["invited_at"])
    return True

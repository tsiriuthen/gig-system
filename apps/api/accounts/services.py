from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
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

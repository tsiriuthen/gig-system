"""Station setup codes, device sign-in and the clock-in QR (backoffice/stations.md, timeclock)."""

import secrets
from datetime import timedelta

from django.core import signing
from django.db import transaction
from django.utils import timezone

from employees.services import hash_token
from stations.models import Station

CODE_HOURS = 24
# No 0/O or 1/I: the code is read off one screen and typed on another.
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 8
OFFLINE_AFTER_MINUTES = 5
QR_SECONDS = 30
_QR_SALT = "stations.qr"


def new_code() -> str:
    return "".join(secrets.choice(ALPHABET) for _ in range(CODE_LENGTH))


def normalize_code(raw: str) -> str:
    """"abcd-efgh", "ABCD EFGH" and "ABCDEFGH" are the same code."""
    return "".join(ch for ch in raw.upper() if ch.isalnum())


def show_code(code: str) -> str:
    return f"{code[:4]}-{code[4:]}"


def issue_code(station: Station) -> str:
    """A new setup code for a station that is not registered yet; the old one stops working."""
    code = new_code()
    station.code_hash = hash_token(code)
    station.code_expires_at = timezone.now() + timedelta(hours=CODE_HOURS)
    station.save(update_fields=["code_hash", "code_expires_at"])
    return show_code(code)


def status(station: Station, now=None) -> str:
    now = now or timezone.now()
    if station.revoked_at:
        return "revoked"
    if not station.registered_at:
        return "pending" if station.code_expires_at and station.code_expires_at > now else "expired"
    if station.last_seen_at and now - station.last_seen_at <= timedelta(minutes=OFFLINE_AFTER_MINUTES):
        return "online"
    return "offline"


INVALID, EXPIRED = "invalid", "expired"


@transaction.atomic
def register(raw_code: str) -> tuple[Station | None, str | None, str | None]:
    """Uses up the code. Returns the station and the device token for the cookie, or why not."""
    code = normalize_code(raw_code)
    if len(code) != CODE_LENGTH:
        return None, None, INVALID
    station = Station.objects.select_for_update().select_related("site").filter(code_hash=hash_token(code)).first()
    if station is None or station.revoked_at or station.registered_at:
        return None, None, INVALID
    if station.code_expires_at <= timezone.now():
        return None, None, EXPIRED
    token = secrets.token_urlsafe(32)
    now = timezone.now()
    station.code_hash = None
    station.code_expires_at = None
    station.registered_at = now
    station.last_seen_at = now
    station.device_token_hash = hash_token(token)
    station.save(update_fields=["code_hash", "code_expires_at", "registered_at", "last_seen_at", "device_token_hash"])
    return station, token, None


def device(token: str | None) -> Station | None:
    """The station this browser registered as, revoked or not."""
    if not token:
        return None
    return Station.objects.select_related("site").filter(device_token_hash=hash_token(token)).first()


def seen(station: Station) -> None:
    """The /station page is open: counts as its signal (online for 5 minutes)."""
    Station.objects.filter(pk=station.pk).update(last_seen_at=timezone.now())


# --- QR ----------------------------------------------------------------------------------

def qr_token(station: Station) -> str:
    """Signed by the server: which station showed it. Good for 30 seconds."""
    return signing.dumps({"s": station.pk, "n": secrets.token_hex(4)}, salt=_QR_SALT, compress=True)


QR_EXPIRED, QR_INVALID, QR_REVOKED = "qr_expired", "qr_invalid", "station_revoked"


def read_qr(token: str) -> tuple[Station | None, str | None]:
    """The station a scanned QR came from, or why it cannot be used."""
    try:
        data = signing.loads(token, salt=_QR_SALT, max_age=QR_SECONDS)
    except signing.SignatureExpired:
        return None, QR_EXPIRED
    except signing.BadSignature:
        return None, QR_INVALID
    station = Station.objects.select_related("site").filter(pk=data.get("s")).first()
    if station is None or station.revoked_at or not station.registered_at:
        return None, QR_REVOKED
    return station, None

import re
from datetime import date

PHONE_PATTERN = re.compile(r"^0\d{9}$")
ZIPCODE_PATTERN = re.compile(r"^\d{5}$")
MIN_AGE = 18


def is_thai_id(value: str) -> bool:
    """13 digits whose last digit is the checksum of the first 12."""
    if not re.fullmatch(r"\d{13}", value):
        return False
    total = sum(int(d) * (13 - i) for i, d in enumerate(value[:12]))
    return (11 - total % 11) % 10 == int(value[12])


def age_on(birth_date: date, today: date) -> int:
    return today.year - birth_date.year - ((today.month, today.day) < (birth_date.month, birth_date.day))

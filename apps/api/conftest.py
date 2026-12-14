import pytest
from django.core.cache import cache
from django.core.management import call_command

from recruitment.models import Site


@pytest.fixture(autouse=True)
def clear_throttle_cache():
    cache.clear()


@pytest.fixture(autouse=True)
def fast_passwords(settings):
    """The real hasher is slow on purpose; tests only need passwords to match."""
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]


@pytest.fixture(scope="session")
def django_db_setup(django_db_setup, django_db_blocker):
    """Load every province, district and subdistrict once; each test's changes roll back."""
    with django_db_blocker.unblock():
        call_command("load_address", verbosity=0)


@pytest.fixture
def address(db):
    """The full address list, loaded once per test session by django_db_setup."""


@pytest.fixture
def sites(db):
    call_command("loaddata", "sample_sites", verbosity=0)
    return Site.objects.all()


@pytest.fixture
def payload(address, sites):
    """A valid application: Bangkok, แขวงรองเมือง เขตปทุมวัน."""
    return {
        "first_name": "มาลี",
        "last_name": "สุขใจ",
        "nickname": "มะลิ",
        "phone": "0891234567",
        "email": "malee.s@gmail.com",
        "birth_date": "2003-05-14",
        "id_card": "1103700123458",
        "race": "ไทย",
        "nationality": "ไทย",
        "religion": "พุทธ",
        "address_line1": "99/1 ซอยพหลโยธิน 5 ถนนพหลโยธิน",
        "address_line2": "",
        "province_id": "10",
        "district_id": "1007",
        "subdistrict_id": "100701",
        "zipcode": "10330",
        "has_vehicle": True,
        "vehicle": "รถจักรยานยนต์",
        "site_ids": ["siam", "ari"],
        "days": ["fri", "sat", "sun"],
        "time_slots": ["afternoon", "evening"],
        "experience": "เคยเป็นพนักงานเสิร์ฟร้านกาแฟ 1 ปี",
        "consent": True,
    }


@pytest.fixture
def staff(sites, settings):
    """The demo backoffice accounts, positions and hourly rates (seed_backoffice)."""
    settings.DEBUG = True
    call_command("seed_backoffice", verbosity=0)
    settings.DEBUG = False


def signed_in(client_class, email):
    from django.contrib.auth import get_user_model

    client = client_class()
    client.force_login(get_user_model().objects.get(email=email))
    return client


@pytest.fixture
def hr(staff):
    from django.test import Client

    return signed_in(Client, "wanna@example.com")


@pytest.fixture
def admin_user(staff):
    from django.test import Client

    return signed_in(Client, "thana@example.com")


@pytest.fixture
def siam_manager(staff):
    """ปกรณ์: manages siam and ari."""
    from django.test import Client

    return signed_in(Client, "pakorn@example.com")


@pytest.fixture
def other_manager(staff):
    """อรุณี: manages rangsit, nonthaburi and bangna, not siam."""
    from django.test import Client

    return signed_in(Client, "arunee@example.com")

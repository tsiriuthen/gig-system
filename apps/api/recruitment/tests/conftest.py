import pytest
from django.core.cache import cache
from django.core.management import call_command

from recruitment.models import Site


@pytest.fixture(autouse=True)
def clear_throttle_cache():
    cache.clear()


@pytest.fixture
def address(db):
    call_command("load_address", verbosity=0)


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

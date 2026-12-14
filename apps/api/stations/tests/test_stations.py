import time
from datetime import timedelta
from unittest import mock

import pytest
from django.test import Client
from django.utils import timezone

from stations import services
from stations.device import COOKIE
from stations.models import Station

BO = "/api/backoffice/stations"
DEVICE = "/api/timeclock/station"


def create(client, site="ari", name="หลังร้าน"):
    return client.post(f"{BO}/", {"site": site, "name": name}, content_type="application/json")


def register(client, code):
    return client.post(f"{DEVICE}/register/", {"code": code}, content_type="application/json")


@pytest.fixture
def made(hr):
    """A new station for อารีย์: (its id, its code)."""
    res = create(hr)
    assert res.status_code == 201, res.json()
    return res.json()["station"]["id"], res.json()["code"]


@pytest.fixture
def device(made):
    """A browser registered as the station."""
    client = Client()
    assert register(client, made[1]).status_code == 201
    return client


# --- Backoffice ---------------------------------------------------------------------------

def test_creates_a_code_like_xxxx_xxxx_for_24_hours(hr):
    res = create(hr)
    body = res.json()
    assert len(body["code"]) == 9 and body["code"][4] == "-"
    assert not set(body["code"].replace("-", "")) & set("01OI")
    station = body["station"]
    assert station["status"] == "pending"
    assert station["created_by"] == "วรรณา ศรีสุข"
    s = Station.objects.get()
    assert timedelta(hours=23, minutes=59) < s.code_expires_at - timezone.now() <= timedelta(hours=24)
    assert body["code"].replace("-", "") not in s.code_hash


def test_the_code_is_shown_only_once(hr, made):
    listed = hr.get(f"{BO}/").json()
    assert "code" not in listed["stations"][0]
    assert made[1] not in str(listed)


def test_list_has_every_site_with_opening_hours(hr, made):
    body = hr.get(f"{BO}/").json()
    assert [s["id"] for s in body["stations"]] == [made[0]]
    siam = next(s for s in body["sites"] if s["id"] == "siam")
    assert siam["hours"] == {"days": [0, 1, 2, 3, 4, 5, 6], "start": "10:00", "end": "22:00"}


def test_name_must_be_new_in_the_site(hr, made):
    res = create(hr)
    assert res.json() == {"name": ["สาขานี้มีเครื่องชื่อนี้แล้ว"]}
    assert create(hr, site="siam").status_code == 201


def test_revoked_name_can_be_used_again(hr, made):
    hr.post(f"{BO}/{made[0]}/revoke/")
    assert create(hr).status_code == 201


def test_rename(hr, made):
    create(hr, name="หน้าร้าน")
    assert hr.patch(f"{BO}/{made[0]}/", {"name": "หน้าร้าน"}, content_type="application/json").status_code == 400
    res = hr.patch(f"{BO}/{made[0]}/", {"name": "ชั้น 2"}, content_type="application/json")
    assert res.json()["station"]["name"] == "ชั้น 2"


def test_new_code_stops_the_old_one(hr, made):
    new = hr.post(f"{BO}/{made[0]}/code/").json()["code"]
    assert register(Client(), made[1]).json()["code"] == "invalid"
    assert register(Client(), new).status_code == 201


def test_cancel_a_code(hr, made):
    assert hr.delete(f"{BO}/{made[0]}/").status_code == 204
    assert register(Client(), made[1]).json()["code"] == "invalid"


def test_registered_station_cannot_be_deleted_or_get_a_code(hr, made, device):
    assert hr.delete(f"{BO}/{made[0]}/").status_code == 409
    assert hr.post(f"{BO}/{made[0]}/code/").status_code == 409


def test_managers_cannot_see_stations(siam_manager):
    assert siam_manager.get(f"{BO}/").status_code == 403
    assert create(siam_manager).status_code == 403


def test_signed_out_is_401():
    assert Client().get(f"{BO}/").status_code == 401


@pytest.mark.parametrize(("minutes", "expected"), [(4, "online"), (6, "offline")])
def test_offline_after_five_minutes_without_a_signal(hr, made, device, minutes, expected):
    Station.objects.update(last_seen_at=timezone.now() - timedelta(minutes=minutes))
    assert hr.get(f"{BO}/").json()["stations"][0]["status"] == expected


def test_expired_code(hr, made):
    Station.objects.update(code_expires_at=timezone.now())
    assert hr.get(f"{BO}/").json()["stations"][0]["status"] == "expired"
    assert register(Client(), made[1]).json() == {"code": "expired", "detail": "รหัสหมดอายุแล้ว ขอรหัสใหม่จาก HR"}


# --- The station computer -----------------------------------------------------------------

def test_register_with_the_code(hr, made):
    client = Client()
    res = register(client, made[1].lower().replace("-", " "))
    assert res.status_code == 201
    assert res.json() == {"site": {"id": "ari", "name": "สาขาอารีย์"}, "name": "หลังร้าน"}
    assert res.cookies[COOKIE]["httponly"]
    assert client.get(f"{DEVICE}/me/").json()["site"]["name"] == "สาขาอารีย์"
    station = hr.get(f"{BO}/").json()["stations"][0]
    assert station["status"] == "online"
    assert station["registered_at"]
    assert station["code_expires_at"] is None


def test_code_works_once(device, made):
    assert register(Client(), made[1]).json()["code"] == "invalid"


def test_wrong_code(sites):
    assert register(Client(), "ABCD-EFGH").json()["detail"] == "รหัสไม่ถูกต้อง ตรวจรหัสจาก HR แล้วลองใหม่"
    assert register(Client(), "ABC").json()["code"] == "invalid"


def test_unregistered_browser(sites):
    assert Client().get(f"{DEVICE}/me/").json()["code"] == "not_registered"
    assert Client().get(f"{DEVICE}/qr/").status_code == 401


def test_qr_is_a_signal(hr, device):
    Station.objects.update(last_seen_at=timezone.now() - timedelta(minutes=10))
    res = device.get(f"{DEVICE}/qr/")
    assert res.json()["expires_in"] == 30
    assert hr.get(f"{BO}/").json()["stations"][0]["status"] == "online"


def test_qr_names_the_station(device):
    station, problem = services.read_qr(device.get(f"{DEVICE}/qr/").json()["token"])
    assert problem is None
    assert station.name == "หลังร้าน"


def test_qr_lasts_30_seconds(device):
    token = device.get(f"{DEVICE}/qr/").json()["token"]
    later = lambda seconds: mock.patch("django.core.signing.time.time", return_value=time.time() + seconds)  # noqa: E731
    with later(29):
        assert services.read_qr(token)[1] is None
    with later(32):
        assert services.read_qr(token) == (None, "qr_expired")


def test_made_up_qr(sites):
    assert services.read_qr("not-a-token") == (None, "qr_invalid")


def test_revoking_stops_the_device_and_its_qr(hr, made, device):
    token = device.get(f"{DEVICE}/qr/").json()["token"]
    res = hr.post(f"{BO}/{made[0]}/revoke/")
    assert res.json()["station"]["revoked"]["by"] == "วรรณา ศรีสุข"
    assert services.read_qr(token) == (None, "station_revoked")
    assert device.get(f"{DEVICE}/qr/").json()["code"] == "revoked"
    assert device.get(f"{DEVICE}/me/").status_code == 410


def test_register_checks_csrf(made):
    client = Client(enforce_csrf_checks=True)
    assert register(client, made[1]).status_code == 403
    token = client.get(f"{DEVICE}/csrf/").json()["csrf_token"]
    res = client.post(f"{DEVICE}/register/", {"code": made[1]}, content_type="application/json", headers={"X-CSRFToken": token})
    assert res.status_code == 201

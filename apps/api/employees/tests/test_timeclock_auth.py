from datetime import date, timedelta

import pytest
from django.test import Client
from django.utils import timezone

from employees.models import Employee, EmployeeSession, PinSetupToken, Position
from employees.services import issue_pin_link
from employees.timeclock_auth import COOKIE, is_weak_pin
from recruitment.models import Site

BASE = "/api/timeclock/auth"
PHONE = "0812345678"
PIN = "482915"


@pytest.fixture
def employee(staff):
    return Employee.objects.create(
        code="EMP-0001", first_name="มาลี", last_name="สุขใจ", phone=PHONE, email="malee@example.com",
        site=Site.objects.get(code="siam"), position=Position.objects.get(code="server"),
        start_date=date(2026, 12, 15), end_date=date(2027, 1, 15), hourly_rate=65,
    )


@pytest.fixture
def link(employee):
    """A fresh PIN setup link; returns the token from the email."""
    return issue_pin_link(employee)[1]


def post(client, path, data):
    return client.post(f"{BASE}/{path}/", data, content_type="application/json")


def activate(client, token, pin=PIN, **extra):
    return post(client, "activate", {"token": token, "pin": pin, **extra})


def login(client, phone=PHONE, pin=PIN, **extra):
    return post(client, "login", {"phone": phone, "pin": pin, **extra})


@pytest.mark.parametrize(("pin", "weak"), [("111111", True), ("123456", True), ("654321", True), ("482915", False), ("123457", False)])
def test_weak_pins(pin, weak):
    assert is_weak_pin(pin) is weak


def test_link_shows_whose_it_is(client, link):
    res = client.get(f"{BASE}/activate/check/", {"token": link})
    assert res.json() == {"name": "มาลี สุขใจ", "masked_phone": "081-xxx-5678"}


def test_setting_a_pin_signs_in(client, link):
    res = activate(client, link)
    assert res.status_code == 200, res.json()
    assert res.json()["code"] == "EMP-0001"
    assert res.cookies[COOKIE]["httponly"]
    assert res.cookies[COOKIE]["max-age"] == 30 * 24 * 60 * 60
    assert client.get(f"{BASE}/me/").json()["site"] == {"id": "siam", "name": "สาขาสยาม"}
    employee = Employee.objects.get()
    assert employee.pin_set_at is not None
    assert employee.pin_hash != PIN


@pytest.mark.parametrize("pin", ["111111", "123456", "12345", "abcdef"])
def test_refuses_easy_or_malformed_pins(client, link, pin):
    res = activate(client, link, pin)
    assert res.status_code == 400
    assert Employee.objects.get().pin_hash == ""


def test_link_works_once(client, link):
    activate(client, link)
    res = activate(Client(), link, "739104")
    assert res.status_code == 410
    assert res.json()["code"] == "used"
    assert client.get(f"{BASE}/activate/check/", {"token": link}).json()["code"] == "used"


def test_expired_link(client, link):
    PinSetupToken.objects.update(expires_at=timezone.now() - timedelta(minutes=1))
    res = activate(client, link)
    assert res.status_code == 410
    assert res.json()["detail"] == "ลิงก์นี้หมดอายุแล้ว ติดต่อ HR เพื่อขอลิงก์ใหม่"


def test_older_link_stops_working_when_a_new_one_is_sent(client, employee):
    old = issue_pin_link(employee)[1]
    issue_pin_link(employee)
    assert activate(client, old).json()["code"] == "invalid"
    assert client.get(f"{BASE}/activate/check/", {"token": "made-up"}).json()["code"] == "invalid"


def test_new_pin_signs_out_every_other_device(client, employee, link):
    activate(client, link)
    phone = Client()
    login(phone)
    assert EmployeeSession.objects.count() == 2
    activate(Client(), issue_pin_link(employee)[1], "739104")
    assert client.get(f"{BASE}/me/").status_code == 401
    assert phone.get(f"{BASE}/me/").status_code == 401
    assert login(Client(), pin="739104").status_code == 200


def test_login_with_phone_and_pin(client, link):
    activate(Client(), link)
    res = login(client)
    assert res.status_code == 200
    assert client.get(f"{BASE}/me/").json()["name"] == "มาลี สุขใจ"


def test_without_remember_the_cookie_ends_with_the_browser(client, link):
    activate(Client(), link)
    res = login(client, remember=False)
    assert res.cookies[COOKIE]["max-age"] == ""


def test_wrong_pin_and_unknown_phone_get_the_same_answer(client, link):
    activate(Client(), link)
    wrong = login(client, pin="739104")
    unknown = login(client, phone="0899999999")
    assert wrong.status_code == unknown.status_code == 400
    assert wrong.json()["detail"] == unknown.json()["detail"] == "เบอร์โทรหรือ PIN ไม่ถูกต้อง"


def test_employee_without_a_pin_cannot_sign_in(client, employee):
    assert login(client).json()["code"] == "invalid_credentials"


def test_five_wrong_pins_lock_for_15_minutes(client, link):
    activate(Client(), link)
    answers = [login(client, pin="739104").json() for _ in range(5)]
    assert [a.get("attempts_left") for a in answers[:4]] == [None, 3, 2, 1]
    assert answers[4] == {"code": "locked", "detail": "บัญชีถูกล็อกชั่วคราว", "minutes_left": 15}
    res = login(client)
    assert res.status_code == 423


def test_setting_a_new_pin_unlocks(client, employee, link):
    activate(Client(), link)
    for _ in range(5):
        login(client, pin="739104")
    activate(Client(), issue_pin_link(employee)[1], "739104")
    assert login(client, pin="739104").status_code == 200


def test_logout_ends_the_sign_in(client, link):
    activate(client, link)
    assert post(client, "logout", {}).status_code == 204
    assert client.get(f"{BASE}/me/").status_code == 401
    assert EmployeeSession.objects.count() == 0


def test_expired_sign_in_is_401(client, link):
    activate(client, link)
    EmployeeSession.objects.update(expires_at=timezone.now())
    assert client.get(f"{BASE}/me/").status_code == 401


def test_backoffice_sign_out_does_not_sign_the_employee_out(client, link):
    activate(client, link)
    client.post("/api/backoffice/auth/logout/")
    assert client.get(f"{BASE}/me/").status_code == 200


def test_checks_csrf(link):
    client = Client(enforce_csrf_checks=True)
    assert activate(client, link).status_code == 403
    token = client.get(f"{BASE}/csrf/").json()["csrf_token"]
    res = client.post(f"{BASE}/activate/", {"token": link, "pin": PIN}, content_type="application/json", headers={"X-CSRFToken": token})
    assert res.status_code == 200
    # Signed in with the cookie: later requests are CSRF-checked too.
    assert client.post(f"{BASE}/logout/").status_code == 403


def test_backoffice_staff_session_is_not_an_employee(hr):
    assert hr.get(f"{BASE}/me/").status_code == 401

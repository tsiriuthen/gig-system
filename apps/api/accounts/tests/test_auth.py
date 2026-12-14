import re

import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client

from accounts.models import StaffProfile
from accounts.management.commands.seed_backoffice import DEMO_PASSWORD

LOGIN = "/api/backoffice/auth/login/"
ME = "/api/backoffice/auth/me/"
RESET = "/api/backoffice/auth/password-reset/"


def login(client, email="wanna@example.com", password=DEMO_PASSWORD):
    return client.post(LOGIN, {"email": email, "password": password}, content_type="application/json")


def test_signs_in_and_stays_signed_in(client, staff):
    res = login(client, "Wanna@Example.com")
    assert res.status_code == 200, res.json()
    assert res.json()["role"] == "hr"
    assert client.get(ME).json()["name"] == "วรรณา ศรีสุข"


def test_manager_gets_only_their_sites(client, staff):
    sites = login(client, "pakorn@example.com").json()["sites"]
    assert [s["id"] for s in sites] == ["siam", "ari"]


def test_hr_gets_every_site(client, staff):
    assert len(login(client).json()["sites"]) == 8


def test_me_without_a_session_is_401_so_the_page_can_say_it_expired(client, staff):
    assert client.get(ME).status_code == 401


def test_logout_ends_the_session(client, staff):
    login(client)
    assert client.post("/api/backoffice/auth/logout/").status_code == 204
    assert client.get(ME).status_code == 401


def test_wrong_password_and_unknown_email_get_the_same_answer(client, staff):
    wrong = login(client, password="wrong-pass-1")
    unknown = login(client, email="nobody@example.com")
    assert wrong.status_code == unknown.status_code == 400
    assert wrong.json()["detail"] == unknown.json()["detail"] == "อีเมลหรือรหัสผ่านไม่ถูกต้อง"


def test_tells_tries_left_only_when_three_or_fewer(client, staff):
    assert login(client, password="x").json()["attempts_left"] is None
    assert login(client, password="x").json()["attempts_left"] == 3
    assert login(client, password="x").json()["attempts_left"] == 2


def test_five_wrong_passwords_lock_the_account_for_15_minutes(client, staff):
    for _ in range(4):
        login(client, password="x")
    res = login(client, password="x")
    assert res.status_code == 423
    assert res.json()["minutes_left"] == 15
    # Even the right password does not get in while locked.
    res = login(client)
    assert res.status_code == 423
    assert res.json()["code"] == "locked"


def test_signing_in_clears_the_wrong_tries(client, staff):
    for _ in range(4):
        login(client, password="x")
    login(client)
    assert StaffProfile.objects.get(code="EMP-0002").failed_logins == 0


def test_switched_off_account_is_told_so_only_with_the_right_password(client, staff):
    get_user_model().objects.filter(email="wanna@example.com").update(is_active=False)
    assert login(client, password="x").json()["code"] == "invalid_credentials"
    res = login(client)
    assert res.status_code == 403
    assert res.json()["detail"] == "บัญชีนี้ถูกปิดการใช้งาน ติดต่อแอดมินระบบ"


def test_login_checks_csrf(staff):
    client = Client(enforce_csrf_checks=True)
    assert login(client).status_code == 403
    token = client.get("/api/backoffice/auth/csrf/").json()["csrf_token"]
    res = client.post(
        LOGIN, {"email": "wanna@example.com", "password": DEMO_PASSWORD},
        content_type="application/json", headers={"X-CSRFToken": token},
    )
    assert res.status_code == 200


def reset_link(client, email="wanna@example.com"):
    assert client.post(RESET, {"email": email}, content_type="application/json").status_code == 202
    return re.search(r"token=(\S+)", mail.outbox[-1].body).group(1)


def test_reset_answers_the_same_whether_or_not_the_account_exists(client, staff):
    assert client.post(RESET, {"email": "nobody@example.com"}, content_type="application/json").status_code == 202
    assert mail.outbox == []
    token = reset_link(client)
    assert mail.outbox[0].to == ["wanna@example.com"]
    assert "http://localhost:3002/reset-password?token=" in mail.outbox[0].body
    assert client.get(f"{RESET}check/", {"token": token}).status_code == 200


def test_reset_sets_a_new_password_once(client, staff):
    token = reset_link(client)
    confirm = lambda: client.post(  # noqa: E731
        f"{RESET}confirm/", {"token": token, "password": "new-pass-2027"}, content_type="application/json"
    )
    assert confirm().status_code == 200
    assert login(client, password="new-pass-2027").status_code == 200
    res = confirm()
    assert res.status_code == 410
    assert res.json()["code"] == "invalid_token"
    assert client.get(f"{RESET}check/", {"token": token}).status_code == 410


@pytest.mark.parametrize(
    ("password", "problems"),
    [
        ("short1", ["อย่างน้อย 10 ตัวอักษร"]),
        ("onlyletters", ["มีทั้งตัวอักษรและตัวเลข"]),
        ("1234567890", ["มีทั้งตัวอักษรและตัวเลข"]),
    ],
)
def test_reset_rejects_weak_passwords(client, staff, password, problems):
    token = reset_link(client)
    res = client.post(f"{RESET}confirm/", {"token": token, "password": password}, content_type="application/json")
    assert res.status_code == 400
    assert res.json()["password"] == problems


def test_reset_rejects_a_made_up_token(client, staff):
    res = client.post(f"{RESET}confirm/", {"token": "MQ.nope", "password": "new-pass-2027"}, content_type="application/json")
    assert res.status_code == 410

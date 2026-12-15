from datetime import timedelta
from decimal import Decimal

import pytest
from django.core import mail
from django.test import Client

from accounts.models import StaffProfile
from attendance.tests.test_attendance import make
from employees import records
from employees.models import HourlyRate, Position
from employees.services import rate_info
from recruitment.models import Site
from recruitment.services import bangkok_today

URL = "/api/backoffice/settings/"


def post(client, path, body=None):
    return client.post(f"{URL}{path}", body or {}, content_type="application/json")


def user(data, code):
    return next(u for u in data["users"] if u["code"] == code)


@pytest.fixture
def permanent(staff):
    return make(code="EMP-0010", kind="permanent", phone="0812345679")


def test_only_admins(hr, siam_manager, admin_user):
    assert hr.get(URL).status_code == 403
    assert siam_manager.get(URL).status_code == 403
    data = admin_user.get(URL).json()
    assert [u["code"] for u in data["users"]] == ["EMP-0001", "EMP-0002", "EMP-0003", "EMP-0005"]
    assert data["quotas"] == {"sick": 30, "personal": 3, "vacation": 6}


# --- Users -------------------------------------------------------------------------------

def test_adding_a_user_emails_a_set_password_link(admin_user, permanent):
    assert [c["code"] for c in admin_user.get(URL).json()["candidates"]] == ["EMP-0010"]
    data = post(admin_user, "users/", {"code": "EMP-0010", "role": "hr"}).json()
    u = user(data, "EMP-0010")
    assert (u["role"], u["password_set"], u["invite_sent_at"] is not None) == ("hr", False, True)
    assert u["history"][0]["text"] == "เพิ่มบัญชี role HR ส่งอีเมลตั้งรหัสผ่าน"
    assert mail.outbox[-1].subject == "ตั้งรหัสผ่าน Gig Backoffice"
    assert data["candidates"] == []
    assert post(admin_user, "users/", {"code": "EMP-0010", "role": "hr"}).json()["code"] == "has_account"


def test_only_hr_or_admin_and_only_permanent_staff(admin_user, permanent):
    assert "role" in post(admin_user, "users/", {"code": "EMP-0010", "role": "manager"}).json()
    make(code="EMP-0011")
    assert post(admin_user, "users/", {"code": "EMP-0011", "role": "hr"}).status_code == 404


def test_resending_the_invite(admin_user, permanent):
    post(admin_user, "users/", {"code": "EMP-0010", "role": "hr"})
    data = post(admin_user, "users/EMP-0010/resend/").json()
    assert user(data, "EMP-0010")["history"][-1]["text"] == "ส่งอีเมลตั้งรหัสผ่านอีกครั้ง"
    assert len(mail.outbox) == 2
    assert post(admin_user, "users/EMP-0002/resend/").json()["code"] == "password_set"


def test_switching_role_between_hr_and_admin(admin_user):
    data = post(admin_user, "users/EMP-0002/role/", {"role": "admin"}).json()
    assert user(data, "EMP-0002")["role"] == "admin"
    assert post(admin_user, "users/EMP-0003/role/", {"role": "hr"}).json()["code"] == "manager_role"


def test_nobody_changes_themself_and_one_admin_stays(admin_user, staff):
    assert post(admin_user, "users/EMP-0001/disable/").json()["code"] == "self"
    assert post(admin_user, "users/EMP-0001/role/", {"role": "hr"}).json()["code"] == "self"
    other = Client()
    post(admin_user, "users/EMP-0002/role/", {"role": "admin"})
    other.force_login(StaffProfile.objects.get(code="EMP-0002").user)
    post(other, "users/EMP-0001/disable/")
    # วรรณา is now the only active admin.
    assert StaffProfile.objects.filter(role="admin", user__is_active=True).count() == 1


def test_a_disabled_account_is_signed_out_and_can_be_enabled(admin_user, hr):
    assert hr.get("/api/backoffice/auth/me/").status_code == 200
    data = post(admin_user, "users/EMP-0002/disable/").json()
    assert user(data, "EMP-0002")["disabled"]["by"] == "ธนา ผู้ดูแล"
    assert hr.get("/api/backoffice/auth/me/").status_code in (401, 403)
    data = post(admin_user, "users/EMP-0002/enable/").json()
    assert user(data, "EMP-0002")["disabled"] is None
    assert [h["text"] for h in user(data, "EMP-0002")["history"]] == ["ปิดบัญชี", "เปิดบัญชี"]


# --- Positions ---------------------------------------------------------------------------

def test_adding_and_renaming_positions(admin_user, staff):
    data = post(admin_user, "positions/", {"name": "บาริสต้า"}).json()
    p = next(x for x in data["positions"] if x["name"] == "บาริสต้า")
    assert p["history"][0]["text"] == "เพิ่มตำแหน่ง"
    assert post(admin_user, "positions/", {"name": "แคชเชียร์"}).json()["name"] == ["มีตำแหน่งชื่อนี้แล้ว"]
    assert "name" in post(admin_user, "positions/", {"name": "ก" * 41}).json()
    data = post(admin_user, f"positions/{p['id']}/rename/", {"name": "บาริสต้าอาวุโส"}).json()
    p = next(x for x in data["positions"] if x["id"] == p["id"])
    assert (p["name"], p["history"][-1]["text"]) == ("บาริสต้าอาวุโส", "เปลี่ยนชื่อจาก บาริสต้า")


def test_a_switched_off_position_keeps_its_people(admin_user, staff):
    e = make()
    post(admin_user, "positions/server/deactivate/")
    assert Position.objects.get(code="server").is_active is False
    e.refresh_from_db()
    assert e.position.code == "server"
    assert "server" not in [p["id"] for p in admin_user.get("/api/backoffice/positions/").json()]
    assert post(admin_user, "positions/server/deactivate/").json()["code"] == "status_changed"
    assert post(admin_user, "positions/server/activate/").status_code == 200


# --- Rates -------------------------------------------------------------------------------

def test_a_rate_set_ahead_applies_from_its_day(admin_user, staff):
    ahead = bangkok_today() + timedelta(days=10)
    data = post(admin_user, "rates/", {"site": "siam", "position": "server", "rate": "72.50", "from": ahead.isoformat()}).json()
    row = next(r for r in data["rates"] if (r["site_id"], r["position_id"]) == ("siam", "server"))
    assert (row["changes"][-1]["rate"], row["changes"][-1]["by"]) == (72.5, "ธนา ผู้ดูแล")
    siam, server = Site.objects.get(code="siam"), Position.objects.get(code="server")
    info = rate_info(siam, server, bangkok_today())
    assert info["upcoming"] == {"rate": "72.50", "from": ahead.isoformat()}
    assert HourlyRate.on(siam, server, ahead).rate == Decimal("72.50")
    # A newer rate for an earlier day replaces it.
    post(admin_user, "rates/", {"site": "siam", "position": "server", "rate": "71", "from": (ahead - timedelta(days=2)).isoformat()})
    assert rate_info(siam, server, bangkok_today())["upcoming"]["rate"] == "71.00"
    assert HourlyRate.objects.filter(site=siam, position=server, effective_from=ahead).exists() is False


def test_rates_cannot_go_back_in_time(admin_user, staff):
    past = (bangkok_today() - timedelta(days=1)).isoformat()
    res = post(admin_user, "rates/", {"site": "siam", "position": "server", "rate": "80", "from": past})
    assert res.json()["from"] == ["ย้อนหลังไม่ได้ เลือกวันนี้หรือหลังจากนี้"]
    assert "rate" in post(admin_user, "rates/", {"site": "siam", "position": "server", "rate": "1.234", "from": past}).json()


def test_cancelling_only_a_rate_set_ahead(admin_user, staff):
    ahead = (bangkok_today() + timedelta(days=5)).isoformat()
    post(admin_user, "rates/", {"site": "ari", "position": "host", "rate": "75", "from": ahead})
    assert post(admin_user, "rates/cancel/", {"site": "ari", "position": "host", "from": ahead}).status_code == 200
    assert post(admin_user, "rates/cancel/", {"site": "ari", "position": "host", "from": ahead}).json()["code"] == "status_changed"
    assert post(admin_user, "rates/cancel/", {"site": "ari", "position": "host", "from": "2026-01-01"}).json()["code"] == "in_effect"


# --- Leave quotas ------------------------------------------------------------------------

def test_quotas_stay_at_or_above_the_law_and_count_at_once(admin_user, permanent):
    errors = post(admin_user, "leave/", {"sick": 29, "personal": 3, "vacation": 400}).json()
    assert errors == {"sick": ["ไม่น้อยกว่า 30 วันตามกฎหมาย"], "vacation": ["ไม่เกิน 365 วัน"]}
    data = post(admin_user, "leave/", {"sick": 30, "personal": 5, "vacation": 10}).json()
    assert (data["quotas"], data["quotas_updated"]["by"]) == ({"sick": 30, "personal": 5, "vacation": 10}, "ธนา ผู้ดูแล")
    assert records.leave_quota(permanent, bangkok_today())["personal"] == 5

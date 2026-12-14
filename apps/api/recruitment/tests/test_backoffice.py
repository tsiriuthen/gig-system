import re
from datetime import timedelta
from decimal import Decimal

import pytest
from django.core import mail

from employees.models import Employee, HourlyRate, PinSetupToken, Position
from employees.services import hash_token
from recruitment.models import Application, Site
from recruitment.services import bangkok_today

URL = "/api/backoffice/applications/"


@pytest.fixture
def apply(client, payload):
    """Send an application through Recruit; returns its id."""

    def send(phone="0891234567", **changes):
        res = client.post("/api/recruit/applications/", {**payload, "phone": phone, **changes}, content_type="application/json")
        assert res.status_code == 201, res.json()
        return Application.objects.get(phone=phone).pk

    return send


def employment(site="siam", position="server", start_in=7, days=30, **extra):
    start = bangkok_today() + timedelta(days=start_in)
    return {"site": site, "position": position, "start": start.isoformat(),
            "end": (start + timedelta(days=days)).isoformat(), "note": "", **extra}


def act(client, pk, action, data=None):
    return client.post(f"{URL}{pk}/{action}/", data or {}, content_type="application/json")


@pytest.fixture
def sent(hr, apply):
    """An application HR has sent to สาขาสยาม."""
    pk = apply()
    assert act(hr, pk, "send", employment()).status_code == 200
    return pk


def test_needs_sign_in(client, staff):
    assert client.get(URL).status_code == 401


def test_new_application_waits_for_hr(hr, siam_manager, apply):
    pk = apply()
    res = hr.get(URL, {"status": "reviewing"}).json()
    assert res["counts"]["reviewing"] == 1
    assert res["results"][0]["id"] == pk
    assert res["results"][0]["preferred_sites"] == [{"id": "siam", "name": "สาขาสยาม"}, {"id": "ari", "name": "สาขาอารีย์"}]
    assert hr.get(f"{URL}summary/").json() == {"waiting": 1}
    # Not sent anywhere yet: no manager sees it.
    assert siam_manager.get(URL).json()["count"] == 0
    assert siam_manager.get(f"{URL}{pk}/").status_code == 404


def test_detail_has_the_whole_form_history_and_what_hr_can_do(hr, apply):
    data = hr.get(f"{URL}{apply()}/").json()
    assert data["id_card"] == "1103700123458"
    assert data["address"]["district"] == "ปทุมวัน"
    assert data["history"][0]["by"] == "ผู้สมัคร"
    assert data["actions"] == ["send", "reject"]


@pytest.mark.parametrize(
    ("changes", "field", "message"),
    [
        ({"site": None}, "site", "เลือกสาขา"),
        ({"position": None}, "position", "เลือกตำแหน่ง"),
        ({"start_in": -1}, "start", "วันเริ่มต้องไม่ก่อนวันนี้"),
        ({"days": -1}, "end", "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม"),
        ({"note": "ก" * 501}, "note", "หมายเหตุไม่เกิน 500 ตัวอักษร"),
    ],
)
def test_send_needs_site_dates_and_position(hr, apply, changes, field, message):
    pk = apply()
    res = act(hr, pk, "send", employment(**changes))
    assert res.status_code == 400
    assert message in res.json()[field]
    assert Application.objects.get(pk=pk).status == "reviewing"


def test_send_refuses_switched_off_positions(hr, apply):
    Position.objects.filter(code="host").update(is_active=False)
    res = act(hr, apply(), "send", employment(position="host"))
    assert res.json()["position"] == ["ตำแหน่งนี้ถูกปิดใช้งาน เลือกตำแหน่งอื่น"]


def test_send_refuses_a_site_and_position_without_a_rate(hr, apply):
    Position.objects.create(code="barista", name="บาริสต้า")
    res = act(hr, apply(), "send", employment(position="barista"))
    assert res.json()["position"] == ["สาขาและตำแหน่งนี้ยังไม่ได้ตั้งค่าแรง ติดต่อแอดมินระบบ"]


def test_sent_application_goes_only_to_that_sites_managers(hr, siam_manager, other_manager, sent):
    data = hr.get(f"{URL}{sent}/").json()
    assert data["status"] == "awaiting_approval"
    assert data["employment"]["rate"]["current"]["rate"] == "65.00"
    assert data["history"][-1] == {"at": data["history"][-1]["at"], "by": "วรรณา ศรีสุข", "text": "ส่งต่อให้สาขาสยาม"}
    assert data["actions"] == ["recall"]

    assert siam_manager.get(f"{URL}summary/").json() == {"waiting": 1}
    assert siam_manager.get(f"{URL}{sent}/").json()["actions"] == ["approve", "return"]
    assert other_manager.get(URL).json()["count"] == 0
    assert other_manager.get(f"{URL}{sent}/").status_code == 404
    assert act(other_manager, sent, "approve").status_code == 404


def test_hr_cannot_approve_and_managers_cannot_reject(hr, siam_manager, sent, apply):
    assert act(hr, sent, "approve").status_code == 403
    res = act(siam_manager, sent, "reject", {"reason": "ไม่ว่าง"})
    assert res.status_code == 409  # not with HR any more
    assert act(siam_manager, sent, "send", employment()).status_code == 409


def test_manager_sends_back_with_a_reason(hr, siam_manager, sent):
    assert act(siam_manager, sent, "return", {"reason": " "}).json()["reason"] == ["ใส่เหตุผล"]
    data = act(siam_manager, sent, "return", {"reason": "ตำแหน่งเต็มแล้ว"}).json()
    assert data["status"] == "reviewing"
    assert data["returned_info"]["reason"] == "ตำแหน่งเต็มแล้ว"
    assert data["returned_info"]["by"] == "ปกรณ์ มีสุข"
    assert data["history"][-1]["text"] == "ไม่อนุมัติ: ตำแหน่งเต็มแล้ว"

    row = hr.get(URL, {"status": "reviewing"}).json()["results"][0]
    assert row["returned"] is True
    # The employment is kept, so HR changes only what needs changing.
    assert hr.get(f"{URL}{sent}/").json()["employment"]["site"]["id"] == "siam"
    # The manager still sees what they decided, under "all".
    assert siam_manager.get(URL, {"status": "all"}).json()["count"] == 1
    assert siam_manager.get(f"{URL}summary/").json() == {"waiting": 0}

    # Sent again, to another site: the send-back note is cleared.
    data = act(hr, sent, "send", employment(site="rangsit")).json()
    assert data["returned_info"] is None


def test_hr_recalls_to_change_the_employment(hr, sent):
    data = act(hr, sent, "recall").json()
    assert data["status"] == "reviewing"
    assert data["history"][-1]["text"] == "ดึงกลับจากสาขาสยามมาแก้ไข"


def test_hr_rejects_with_a_reason(hr, apply):
    pk = apply()
    data = act(hr, pk, "reject", {"reason": "ข้อมูลไม่ครบ"}).json()
    assert data["status"] == "rejected"
    assert data["reject_reason"] == "ข้อมูลไม่ครบ"
    assert data["actions"] == []


def test_approve_hires_locks_the_rate_and_emails_a_pin_link(hr, siam_manager, sent):
    site, position = Site.objects.get(code="siam"), Position.objects.get(code="server")
    HourlyRate.objects.create(site=site, position=position, rate=Decimal(80), effective_from=bangkok_today() + timedelta(days=3))

    res = act(siam_manager, sent, "approve")
    assert res.status_code == 200, res.json()
    data = res.json()
    assert data["status"] == "hired"
    assert data["pin_email_sent"] is True
    assert data["employee"]["code"] == "EMP-0004"  # EMP-0001 to 0003 and 0005 are the demo staff accounts
    assert data["employee"]["pin_email"]["sent"] is True

    employee = Employee.objects.get()
    term = employee.terms.get()
    assert term.rate == Decimal(65)  # today's rate, not the one starting later
    sent_start = bangkok_today() + timedelta(days=7)
    assert (term.start, term.end) == (sent_start, sent_start + timedelta(days=30))
    assert employee.type == "temp"
    # The first shift is the days and times the applicant picked (R5-Q1).
    shift = employee.shifts.get()
    assert (shift.days, shift.start, shift.end) == (["fri", "sat", "sun"], "12:00", "24:00")
    assert (employee.site, employee.position, employee.phone) == (site, position, "0891234567")

    assert mail.outbox[0].to == ["malee.s@gmail.com"]
    token = re.search(r"/activate\?token=(\S+)", mail.outbox[0].body).group(1)
    assert PinSetupToken.objects.get(token_hash=hash_token(token)).employee == employee
    assert "089-xxx-4567" in mail.outbox[0].body

    texts = [h["text"] for h in data["history"]]
    assert texts[-2].startswith("อนุมัติ รับเข้าทำงานที่สาขาสยาม ตำแหน่งพนักงานเสิร์ฟ รหัสพนักงาน EMP-0004")
    assert texts[-1] == "ส่งอีเมลลิงก์ตั้ง PIN ไปที่ malee.s@gmail.com"
    assert hr.get(URL, {"status": "hired"}).json()["count"] == 1


def test_approving_twice_is_a_conflict(siam_manager, sent):
    act(siam_manager, sent, "approve")
    res = act(siam_manager, sent, "approve")
    assert res.status_code == 409
    assert res.json()["code"] == "status_changed"
    assert Employee.objects.count() == 1


def test_admin_can_approve_any_site(admin_user, sent):
    assert act(admin_user, sent, "approve").json()["status"] == "hired"


def test_hire_stands_when_the_email_fails_and_can_be_sent_again(siam_manager, sent, monkeypatch):
    def broken(*args, **kwargs):
        raise OSError("SMTP down")

    monkeypatch.setattr("employees.services.send_mail", broken)
    data = act(siam_manager, sent, "approve").json()
    assert data["status"] == "hired"
    assert data["pin_email_sent"] is False
    assert data["employee"]["pin_email"]["sent"] is False
    assert data["actions"] == ["resend_pin_email"]

    monkeypatch.undo()
    data = act(siam_manager, sent, "resend-pin-email").json()
    assert data["pin_email_sent"] is True
    # Only the newest link works.
    assert PinSetupToken.objects.filter(used_at=None, revoked_at=None).count() == 1


def test_list_searches_filters_and_pages(hr, apply):
    apply("0810000001", first_name="สมชาย", last_name="ใจดี")
    apply("0810000002", first_name="สมหญิง", last_name="รักดี", site_ids=["rangsit"])
    apply("0810000003", first_name="วิชัย", last_name="ใจดี")

    names = lambda **q: [r["first_name"] for r in hr.get(URL, q).json()["results"]]  # noqa: E731
    assert names(q="สม ใจดี") == ["สมชาย"]
    assert names(q="0810000003") == ["วิชัย"]
    assert names(preferred_site="rangsit") == ["สมหญิง"]
    assert names(site="rangsit", status="reviewing") == ["สมหญิง"]
    # Waiting longest first while it is with HR; newest first under "all".
    assert names(status="reviewing") == ["สมชาย", "สมหญิง", "วิชัย"]
    assert names(status="all") == ["วิชัย", "สมหญิง", "สมชาย"]

    page = hr.get(URL, {"page_size": 10, "page": 9}).json()
    assert (page["count"], page["page"]) == (3, 1)
    assert hr.get(URL, {"page_size": 7}).status_code == 400
    assert hr.get(URL, {"status": "pending"}).status_code == 400
    counts = hr.get(URL, {"q": "ใจดี"}).json()["counts"]
    assert counts == {"reviewing": 2, "awaiting_approval": 0, "hired": 0, "rejected": 0, "all": 2}


def test_options_for_the_employment_form(hr, staff):
    Position.objects.filter(code="host").update(is_active=False)
    data = hr.get(f"{URL}options/").json()
    assert {"id": "host", "name": "พนักงานต้อนรับ", "inactive": True} in data["positions"]
    assert {"site_id": "siam", "position_id": "server", "changes": [{"rate": 65.0, "from": "2026-01-01"}]} in data["rates"]
    assert data["managers"]["siam"] == "ปกรณ์ มีสุข"


def test_positions_and_rate(hr, staff):
    assert [p["id"] for p in hr.get("/api/backoffice/positions/").json()] == ["server", "cashier", "kitchen", "host"]
    res = hr.get("/api/backoffice/rate/", {"site": "siam", "position": "server"}).json()
    assert res == {"current": {"rate": "65.00", "from": "2026-01-01"}, "upcoming": None}

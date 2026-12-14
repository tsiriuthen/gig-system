from datetime import date

import pytest
from recruitment.models import Application, Site
from recruitment.validators import is_thai_id
from recruitment.views import ApplicationThrottle

URL = "/api/recruit/applications/"


def post(client, data):
    return client.post(URL, data, content_type="application/json")


@pytest.fixture
def today(monkeypatch):
    """Pin Bangkok's date to 14 Dec 2026 (พ.ศ. 2569)."""
    # Import every view first: a module first imported while the date is pinned would keep the
    # pinned function after the test (`from recruitment.services import bangkok_today`).
    import config.urls  # noqa: F401

    def pin(d=date(2026, 12, 14)):
        monkeypatch.setattr("recruitment.serializers.bangkok_today", lambda: d)
        monkeypatch.setattr("recruitment.services.bangkok_today", lambda: d)

    pin()
    return pin


def test_creates_an_application_with_a_running_number(client, payload, today):
    res = post(client, payload)
    assert res.status_code == 201, res.json()
    assert res.json() == {"application_no": "RC-2569-00001"}

    app = Application.objects.get()
    assert app.status == "reviewing"
    assert app.subdistrict_id == "100701"
    assert sorted(app.sites.values_list("code", flat=True)) == ["ari", "siam"]
    assert app.days == ["fri", "sat", "sun"]
    assert app.consented_at is not None

    second = post(client, {**payload, "phone": "0899999999"})
    assert second.json() == {"application_no": "RC-2569-00002"}


def test_number_restarts_each_buddhist_year(client, payload, today):
    post(client, payload)
    today(date(2027, 1, 2))
    res = post(client, {**payload, "phone": "0899999999"})
    assert res.json() == {"application_no": "RC-2570-00001"}


def test_works_without_a_session_or_csrf_token(payload, today):
    from django.test import Client

    res = Client(enforce_csrf_checks=True).post(URL, payload, content_type="application/json")
    assert res.status_code == 201


def test_same_phone_waiting_for_review_is_refused(client, payload, today):
    post(client, payload)
    res = post(client, payload)
    assert res.status_code == 409
    assert res.json()["code"] == "duplicate_pending"
    assert Application.objects.count() == 1


def test_same_phone_can_apply_again_after_rejection(client, payload, today):
    post(client, payload)
    Application.objects.update(status="rejected")
    res = post(client, payload)
    assert res.status_code == 201


def test_employee_phone_is_told_to_sign_in_instead(client, payload, today, staff):
    from employees.models import Employee, Position

    Employee.objects.create(
        code="EMP-9999", first_name="มาลี", last_name="สุขใจ", phone=payload["phone"], email=payload["email"],
        site=Site.objects.get(code="siam"), position=Position.objects.get(code="server"),
        start_date=date(2026, 12, 15),
    )
    res = post(client, payload)
    assert res.status_code == 409
    assert res.json()["code"] == "already_employee"


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("first_name", "  ", "กรอกชื่อ"),
        ("phone", "891234567", "เบอร์โทรต้องเป็นตัวเลข 10 หลัก ขึ้นต้นด้วย 0"),
        ("phone", "1891234567", "เบอร์โทรต้องเป็นตัวเลข 10 หลัก ขึ้นต้นด้วย 0"),
        ("email", "malee", "รูปแบบอีเมลไม่ถูกต้อง เช่น somchai@gmail.com"),
        ("id_card", "110370012345", "เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก"),
        ("id_card", "1103700123450", "เลขบัตรประชาชนไม่ถูกต้อง ตรวจสอบอีกครั้ง"),
        ("birth_date", "2008-12-15", "ต้องมีอายุ 18 ปีขึ้นไป"),
        ("religion", "", "กรอกศาสนา"),
        ("zipcode", "1033", "รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก"),
        ("site_ids", [], "เลือกอย่างน้อย 1 สถานที่"),
        ("site_ids", ["siam", "nowhere"], "มีสถานที่ที่ไม่เปิดรับสมัครแล้ว เลือกใหม่อีกครั้ง"),
        ("days", [], "เลือกอย่างน้อย 1 วัน"),
        ("days", ["holiday"], "วันไม่ถูกต้อง"),
        ("time_slots", [], "เลือกอย่างน้อย 1 ช่วงเวลา"),
        ("experience", "ก" * 501, "ไม่เกิน 500 ตัวอักษร"),
        ("consent", False, "ต้องยินยอมก่อนส่งใบสมัคร"),
    ],
)
def test_field_errors_match_the_form(client, payload, today, field, value, message):
    res = post(client, {**payload, field: value})
    assert res.status_code == 400
    errors = res.json()[field]
    flat = errors if isinstance(errors, list) else [m for ms in errors.values() for m in ms]
    assert message in flat
    assert not Application.objects.exists()


def test_turns_18_today_is_old_enough(client, payload, today):
    res = post(client, {**payload, "birth_date": "2008-12-14"})
    assert res.status_code == 201


def test_missing_required_fields_are_all_reported(client, address, sites):
    res = post(client, {})
    assert res.status_code == 400
    assert {"first_name", "phone", "email", "id_card", "religion", "site_ids", "consent"} <= res.json().keys()


def test_subdistrict_must_belong_to_the_district(client, payload, today):
    res = post(client, {**payload, "district_id": "1001"})
    assert res.status_code == 400
    assert "subdistrict_id" in res.json()


def test_district_must_belong_to_the_province(client, payload, today):
    res = post(client, {**payload, "province_id": "12"})
    assert res.status_code == 400
    assert "district_id" in res.json()


def test_vehicle_is_required_only_with_one(client, payload, today):
    res = post(client, {**payload, "vehicle": ""})
    assert res.json()["vehicle"] == ["ระบุยานพาหนะ เช่น รถจักรยานยนต์"]

    res = post(client, {**payload, "has_vehicle": False, "vehicle": "รถยนต์"})
    assert res.status_code == 201
    assert Application.objects.get().vehicle == ""


def test_closed_site_cannot_be_chosen(client, payload, sites, today):
    sites.filter(code="ari").update(is_hiring=False)
    res = post(client, payload)
    assert res.status_code == 400
    assert "site_ids" in res.json()


def test_sends_are_rate_limited_per_ip(client, payload, today, monkeypatch):
    monkeypatch.setattr(ApplicationThrottle, "THROTTLE_RATES", {"applications": "2/hour"})
    codes = [post(client, {**payload, "phone": f"08900000{i:02d}"}).status_code for i in range(3)]
    assert codes == [201, 201, 429]


@pytest.mark.parametrize(
    ("value", "valid"),
    [("1103700123458", True), ("1101700203450", True), ("1103700123450", False), ("abc", False)],
)
def test_thai_id_checksum(value, valid):
    assert is_thai_id(value) is valid

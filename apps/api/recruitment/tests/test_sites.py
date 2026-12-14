import pytest
from django.core import mail

from accounts.models import StaffProfile
from attendance.tests.test_attendance import make, make_station
from employees.models import Employee
from recruitment.models import Site
from stations.models import Station

URL = "/api/backoffice/sites/"
FORM = {
    "name": "สาขาลาดพร้าว", "address": "ลาดพร้าว กรุงเทพฯ", "lat": 13.8162, "lng": 100.5609,
    "hours": {"days": [0, 1, 2, 3, 4], "start": "10:00", "end": "22:00"}, "late_threshold": 10,
}


def post(client, path, body=None):
    return client.post(f"{URL}{path}", body or {}, content_type="application/json")


def site(client, code):
    return next(s for s in client.get(URL).json()["sites"] if s["id"] == code)


def test_only_hr_and_admins(siam_manager, hr, admin_user):
    assert siam_manager.get(URL).status_code == 403
    assert hr.get(URL).status_code == 200
    assert admin_user.get(URL).status_code == 200


def test_the_list_shows_what_other_modules_read(hr, staff):
    make_station()
    s = site(hr, "siam")
    assert (s["name"], s["late_threshold"], s["station_count"], s["closed"]) == ("สาขาสยาม", 15, 1, None)
    assert s["managers"] == ["EMP-0003"]
    assert s["location"]["lat"] > 13


def test_adding_a_site(hr, staff):
    res = post(hr, "", FORM)
    assert res.status_code == 201, res.json()
    s = res.json()["site"]
    assert (s["name"], s["address"], s["late_threshold"], s["managers"]) == ("สาขาลาดพร้าว", "ลาดพร้าว กรุงเทพฯ", 10, [])
    assert s["hours"] == FORM["hours"]
    assert s["history"][0]["text"] == "เพิ่มสาขา"
    assert Site.objects.get(code=s["id"]).open_days == ["mon", "tue", "wed", "thu", "fri"]


def test_the_form_is_checked(hr, staff):
    bad = {**FORM, "name": "สาขาสยาม", "lat": None, "hours": {"days": [], "start": "10:00", "end": "10:00"}, "late_threshold": 61}
    errors = post(hr, "", bad).json()
    assert errors["name"] == ["มีสาขาชื่อนี้แล้ว"]
    assert set(errors) >= {"lat", "hours", "late_threshold"}


def test_editing_logs_what_changed(hr, staff):
    s = post(hr, "ari/", {**FORM, "name": "สาขาอารีย์", "late_threshold": 10}).json()["site"]
    assert s["late_threshold"] == 10
    assert s["history"][-1]["text"].startswith("แก้ที่อยู่, พิกัด, เวลาทำการเป็น จ. อ. พ. พฤ. ศ. 10:00–22:00, เกณฑ์สายเป็น 10 นาที")
    # Saving the same form again changes nothing.
    assert len(post(hr, "ari/", {**FORM, "name": "สาขาอารีย์", "late_threshold": 10}).json()["site"]["history"]) == len(s["history"])


def test_a_new_late_threshold_counts_at_the_next_clock_in(hr, staff):
    from attendance import services
    from attendance.tests.test_attendance import DAY, bkk

    post(hr, "siam/", {**FORM, "name": "สาขาสยาม", "late_threshold": 10})
    e = make()
    r = services.scan(e, make_station()[0], bkk(DAY, 9, 12))
    assert r["late_minutes"] == 12


def test_adding_a_permanent_employee_without_an_account_emails_a_set_password_link(hr, staff):
    e = make(code="EMP-0010", kind="permanent")
    s = post(hr, "pattaya/managers/", {"code": e.code}).json()["site"]
    assert s["managers"] == ["EMP-0010"]
    profile = StaffProfile.objects.get(code="EMP-0010")
    assert (profile.role, profile.user.has_usable_password()) == ("manager", False)
    assert mail.outbox[-1].to == [e.email]
    assert "ส่งอีเมลตั้งรหัสผ่าน" in s["history"][-1]["text"]
    assert post(hr, "pattaya/managers/", {"code": e.code}).json()["code"] == "already_manager"


def test_an_existing_account_joins_without_an_email(hr, staff):
    s = post(hr, "pattaya/managers/", {"code": "EMP-0003"}).json()["site"]
    assert s["managers"] == ["EMP-0003"]
    assert mail.outbox == []
    assert set(StaffProfile.objects.get(code="EMP-0003").sites.values_list("code", flat=True)) == {"siam", "ari", "pattaya"}


def test_temporary_staff_cannot_join_a_team(hr, staff):
    make(code="EMP-0011")
    assert post(hr, "siam/managers/", {"code": "EMP-0011"}).status_code == 404


def test_the_last_manager_of_an_open_site_stays(hr, staff):
    assert post(hr, "siam/managers/EMP-0003/remove/").json()["code"] == "last_manager"
    post(hr, "siam/managers/", {"code": "EMP-0005"})
    s = post(hr, "siam/managers/EMP-0003/remove/").json()["site"]
    assert s["managers"] == ["EMP-0005"]


def test_a_site_with_staff_cannot_close(hr, staff):
    make()
    res = post(hr, "siam/close/")
    assert (res.status_code, res.json()["code"], res.json()["count"]) == (409, "has_staff", 1)


def test_closing_revokes_stations_and_stops_hiring_then_it_reopens(hr, client, staff):
    make_station("pattaya")
    s = post(hr, "pattaya/close/").json()["site"]
    assert (s["station_count"], s["closed"]["by"]) == (0, "วรรณา ศรีสุข")
    assert Station.objects.get().revoked_at is not None
    assert "pattaya" not in [x["id"] for x in client.get("/api/recruit/sites/").json()]
    again = post(hr, "pattaya/close/")
    assert again.json()["code"] == "status_changed", (again.status_code, again.json())
    s = post(hr, "pattaya/reopen/").json()["site"]
    assert s["closed"] is None
    assert [h["text"] for h in s["history"]][-2:] == ["ปิดสาขา ยกเลิกเครื่อง Station ทั้งหมด", "เปิดสาขากลับ"]


def test_candidates_are_permanent_staff(hr, staff):
    make()
    make(code="EMP-0010", kind="permanent", phone="0812345679")
    people = hr.get(URL).json()["candidates"]
    assert [(p["code"], p["has_account"]) for p in people] == [
        ("EMP-0001", True), ("EMP-0002", True), ("EMP-0003", True), ("EMP-0005", True), ("EMP-0010", False),
    ]
    Employee.objects.filter(code="EMP-0010").update(hold=Employee.Hold.TERMINATED)
    assert "EMP-0010" not in [p["code"] for p in hr.get(URL).json()["candidates"]]

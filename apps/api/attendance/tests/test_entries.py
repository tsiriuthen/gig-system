from datetime import timedelta

import pytest

from accounts.models import StaffProfile
from attendance import entries, offsite, services
from attendance.models import TimeEntry
from attendance.tests.test_attendance import DAY, bkk, make, make_station

URL = "/api/backoffice/time-entries/"
REASON = "ลืมสแกนออก หัวหน้ายืนยันว่าออก 18:00"


@pytest.fixture
def siam(staff):
    return make_station()[0]


@pytest.fixture
def at_work(monkeypatch):
    """The list closes overdue entries as of now; these tests are still working on DAY at noon."""
    monkeypatch.setattr("django.utils.timezone.now", lambda: bkk(DAY, 12))


def worked(temp, siam, start=(8, 53), end=(18, 7)):
    services.scan(temp, siam, bkk(DAY, *start))
    services.scan(temp, siam, bkk(DAY, *end))
    return TimeEntry.objects.get(employee=temp, clock_in_at=bkk(DAY, *start))


def rows(client):
    res = client.get(URL)
    assert res.status_code == 200
    return {r["id"]: r for r in res.json()["entries"]}


def post(client, pk, action, body=None):
    return client.post(f"{URL}{pk}/{action}/", body or {}, content_type="application/json")


def profile(email):
    return StaffProfile.objects.get(user__email=email)


# --- Temporary staff: adjusting ----------------------------------------------------------

def test_a_closed_temp_entry_waits_to_be_adjusted(hr, siam):
    e = worked(make(), siam)
    r = rows(hr)[e.pk]
    assert (r["status"], r["in"], r["out"], r["in_method"], r["employee_type"]) == ("normal", "08:53", "18:07", "qr", "temp")
    assert hr.get(f"{URL}summary/").json() == {"waiting": 1}


def test_adjusting_needs_a_reason_and_keeps_the_times_as_clocked(hr, siam):
    e = worked(make(), siam)
    assert post(hr, e.pk, "edit", {"in": "09:00", "out": "18:00", "reason": " "}).json()["code"] == "reason_required"
    r = post(hr, e.pk, "edit", {"in": "09:00", "out": "18:00", "reason": REASON}).json()["entry"]
    assert (r["status"], r["in"], r["out"], r["in_method"], r["out_method"]) == ("edited", "09:00", "18:00", "manual", "manual")
    assert r["original"] == {"in": "08:53", "out": "18:07"}
    assert r["history"][0] == {"at": r["history"][0]["at"], "by": "วรรณา ศรีสุข", "text": "ปรับเวลา 08:53–18:07 เป็น 09:00–18:00", "reason": REASON}
    # Adjusting again keeps the first times (reports.md).
    r = post(hr, e.pk, "edit", {"in": "09:15", "out": "18:00", "reason": "แก้อีกครั้ง"}).json()["entry"]
    assert r["original"] == {"in": "08:53", "out": "18:07"}
    assert len(r["history"]) == 2
    assert services.counted_minutes(e.employee, DAY, DAY) == 8 * 60 + 45
    assert hr.get(f"{URL}summary/").json() == {"waiting": 0}


def test_an_out_time_before_the_in_time_is_the_next_day(hr, siam):
    e = worked(make(), siam, (18, 0), (23, 0))
    post(hr, e.pk, "edit", {"in": "18:00", "out": "02:00", "reason": REASON})
    e.refresh_from_db()
    assert e.clock_out_at == bkk(DAY + timedelta(days=1), 2)


def test_bad_times_are_refused(hr, siam):
    e = worked(make(), siam)
    for body in ({"in": "9:00", "out": "18:00"}, {"in": "09:00", "out": "09:00"}, {"in": "25:00", "out": "18:00"}):
        assert post(hr, e.pk, "edit", {**body, "reason": REASON}).json()["code"] == "invalid_time"


def test_confirming_keeps_the_times(siam_manager, siam):
    e = worked(make(), siam)
    r = post(siam_manager, e.pk, "confirm").json()["entry"]
    assert (r["status"], r["in"], r["out"], r["original"]) == ("edited", "08:53", "18:07", None)
    assert r["history"][0]["text"] == "ยืนยันเวลา 08:53–18:07 ตามที่ลงไว้"
    assert post(siam_manager, e.pk, "confirm").json()["code"] == "status_changed"


def test_an_entry_the_system_closed_needs_times_not_a_confirmation(hr, siam):
    temp = make()
    services.scan(temp, siam, bkk(DAY, 9))
    services.close_overdue(bkk(DAY + timedelta(days=1), 3))
    e = TimeEntry.objects.get()
    r = rows(hr)[e.pk]
    assert (r["status"], r["out"], r["out_method"]) == ("auto_closed", None, "auto")
    assert post(hr, e.pk, "confirm").json()["code"] == "status_changed"
    r = post(hr, e.pk, "edit", {"in": "09:00", "out": "18:00", "reason": REASON}).json()["entry"]
    assert (r["status"], r["original"]) == ("edited", {"in": "09:00", "out": None})


def test_working_and_offsite_waiting_entries_cannot_be_adjusted(hr, siam, at_work):
    temp = make()
    services.scan(temp, siam, bkk(DAY, 9))
    e = TimeEntry.objects.get()
    assert rows(hr)[e.pk]["status"] == "open"
    assert post(hr, e.pk, "edit", {"in": "09:00", "out": "18:00", "reason": REASON}).json()["code"] == "still_working"
    offsite.send(temp, site_code="siam", action="out", reason="ออกไปช่วยงานอีเวนต์นอกสาขา", now=bkk(DAY, 17))
    assert rows(hr)[e.pk]["pending"] == "offsite"
    assert post(hr, e.pk, "edit", {"in": "09:00", "out": "18:00", "reason": REASON}).json()["code"] == "offsite_pending"


def test_a_rejected_offsite_entry_can_be_adjusted_to_count(hr, siam):
    temp = make()
    services.scan(temp, siam, bkk(DAY, 9))
    req = offsite.send(temp, site_code="siam", action="out", reason="ออกไปช่วยงานอีเวนต์นอกสาขา", now=bkk(DAY, 17))
    offsite.decide(profile("pakorn@example.com"), req.pk, approve=False, reason="ไม่ได้มอบหมาย")
    e = TimeEntry.objects.get()
    r = rows(hr)[e.pk]
    assert (r["status"], r["rejected_note"], r["history"][0]["text"]) == ("rejected", "ไม่ได้มอบหมาย", "ไม่อนุมัติคำขอนอกสถานที่ (ออกงาน)")
    assert post(hr, e.pk, "edit", {"in": "09:00", "out": "17:00", "reason": "ตรวจแล้วไปจริง"}).json()["entry"]["status"] == "edited"
    assert services.counted_minutes(temp, DAY, DAY) == 8 * 60


def test_permanent_staff_are_not_adjusted(hr, siam):
    e = worked(make(kind="permanent"), siam)
    assert rows(hr)[e.pk]["status"] == "normal"
    assert hr.get(f"{URL}summary/").json() == {"waiting": 0}
    assert post(hr, e.pk, "edit", {"in": "09:00", "out": "18:00", "reason": REASON}).json()["code"] == "permanent"


# --- Permanent staff: days without a shift -----------------------------------------------

def day_off(code="EMP-0010", phone="0812345679"):
    return make(code=code, kind="permanent", days=["tue"], phone=phone)  # DAY is a Monday.


def test_a_day_without_a_shift_waits_for_someone_else(hr, siam_manager, siam):
    e = worked(day_off(), siam)
    r = rows(hr)[e.pk]
    assert (r["status"], r["pending"], r["shift"]) == ("pending", "no_shift", None)
    assert post(hr, e.pk, "reject", {"reason": ""}).json()["code"] == "reason_required"
    r = post(siam_manager, e.pk, "approve").json()["entry"]
    assert (r["status"], r["history"][0]["text"]) == ("normal", "อนุมัติการลงเวลาในวันที่ไม่มีกะ")
    assert post(hr, e.pk, "approve").json()["code"] == "status_changed"


def test_rejecting_a_day_without_a_shift(hr, siam):
    e = worked(day_off(), siam)
    r = post(hr, e.pk, "reject", {"reason": "วันนี้ไม่ได้ให้เข้างาน"}).json()["entry"]
    assert (r["status"], r["rejected_note"]) == ("rejected", "วันนี้ไม่ได้ให้เข้างาน")
    assert services.counted_minutes(e.employee, DAY, DAY) == 0


def test_nobody_decides_their_own_day(siam_manager, hr, siam):
    e = worked(day_off(code="EMP-0003"), siam)  # ปกรณ์'s own employee code
    r = rows(siam_manager)[e.pk]
    assert r["own"] is True
    assert siam_manager.get(f"{URL}summary/").json() == {"waiting": 0}
    assert post(siam_manager, e.pk, "approve").json()["code"] == "own_entry"
    assert post(hr, e.pk, "approve").status_code == 200


def test_a_day_without_a_shift_is_decided_after_the_clock_out(hr, siam, at_work):
    services.scan(day_off(), siam, bkk(DAY, 9))
    e = TimeEntry.objects.get()
    assert rows(hr)[e.pk]["status"] == "open"
    assert post(hr, e.pk, "approve").json()["code"] == "status_changed"


# --- Who sees what -----------------------------------------------------------------------

def test_a_manager_sees_only_their_sites(other_manager, admin_user, siam):
    e = worked(make(), siam)
    assert e.pk not in rows(other_manager)
    assert post(other_manager, e.pk, "confirm").status_code == 404
    assert e.pk in rows(admin_user)


def test_late_thresholds_come_from_the_sites(hr, staff):
    assert hr.get(URL).json()["late_thresholds"]["siam"] == 15


def test_waiting_counts_only_what_the_user_can_act_on(siam):
    temp = make()
    worked(temp, siam)
    worked(day_off(), siam)
    assert entries.waiting(profile("wanna@example.com")) == 2
    assert entries.waiting(profile("arunee@example.com")) == 0

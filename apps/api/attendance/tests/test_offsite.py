from datetime import timedelta

import pytest
from django.core import mail

from accounts.models import StaffProfile
from attendance import offsite, services
from attendance.models import OffsiteRequest, TimeEntry
from attendance.tests.test_attendance import DAY, bkk, make, make_station, phone, today_employee

URL = "/api/backoffice/offsite/"
REASON = "ไปช่วยออกบูธงานอีเวนต์ที่สนามหลวง"


def send(e, action="in", at=None, **kw):
    return offsite.send(e, site_code="siam", action=action, reason=REASON, now=at or bkk(DAY, 9), **kw)


@pytest.fixture
def temp(staff):
    return make()


def manager_profile(email="pakorn@example.com"):
    return StaffProfile.objects.get(user__email=email)


# --- Rules -------------------------------------------------------------------------------

def test_offsite_clock_in_waits_and_does_not_count(temp):
    req = send(temp, lat=13.75, lng=100.50, accuracy=20)
    entry = req.entry
    assert (entry.status, entry.clock_in_method) == ("pending_approval", "offsite")
    assert services.state(services.open_entry(temp)) == "on_duty"
    services.scan(temp, make_station()[0], bkk(DAY, 18))
    entry.refresh_from_db()
    assert entry.status == "pending_approval"
    assert services.counted_minutes(temp, DAY, DAY) == 0
    offsite.decide(manager_profile(), req.pk, approve=True)
    entry.refresh_from_db()
    assert entry.status == "normal"
    assert services.counted_minutes(temp, DAY, DAY) == 9 * 60


def test_offsite_clock_out_closes_the_open_entry(temp):
    services.scan(temp, make_station()[0], bkk(DAY, 9))
    req = send(temp, "out", bkk(DAY, 17))
    entry = TimeEntry.objects.get()
    assert (entry.clock_out_method, entry.status) == ("offsite", "pending_approval")
    assert services.open_entry(temp) is None
    offsite.decide(manager_profile(), req.pk, approve=False, reason="ไม่ได้มอบหมายงานนอกสถานที่")
    entry.refresh_from_db()
    assert (entry.status, entry.decision_note) == ("rejected", "ไม่ได้มอบหมายงานนอกสถานที่")
    day = services.history(temp, DAY, now=bkk(DAY, 20))[0]
    assert (day["status"], day["note"]) == ("rejected", "เหตุผล: ไม่ได้มอบหมายงานนอกสถานที่")
    assert day["segments"][0]["offsite"] is True


def test_both_requests_must_be_approved(temp):
    first = send(temp)
    second = send(temp, "out", bkk(DAY, 17))
    offsite.decide(manager_profile(), first.pk, approve=True)
    assert TimeEntry.objects.get().status == "pending_approval"
    offsite.decide(manager_profile(), second.pk, approve=True)
    assert TimeEntry.objects.get().status == "normal"


def test_second_clock_in_while_one_waits(temp):
    send(temp)
    with pytest.raises(services.ClockError) as err:
        send(temp, at=bkk(DAY, 10))
    assert err.value.detail["code"] == "already_pending"


def test_clock_out_needs_an_open_entry(temp):
    with pytest.raises(services.ClockError) as err:
        send(temp, "out")
    assert err.value.detail["code"] == "not_working"


def test_temp_without_a_shift_cannot_send(staff):
    e = make(days=["sat"])
    with pytest.raises(services.ClockError) as err:
        send(e)
    assert err.value.detail["code"] == "no_shift"


def test_only_the_employees_site(temp):
    with pytest.raises(services.ClockError) as err:
        offsite.send(temp, site_code="ari", action="in", reason=REASON, now=bkk(DAY, 9))
    assert err.value.detail["code"] == "wrong_site"


def test_rejected_clock_in_ends_the_shift(temp):
    req = send(temp)
    offsite.decide(manager_profile(), req.pk, approve=False, reason="ไม่ได้มอบหมายงาน")
    assert services.open_entry(temp) is None


def test_site_managers_get_an_email(temp):
    send(temp)
    # pytest-django runs on_commit callbacks only with transaction=True; call it directly.
    offsite._tell_managers(OffsiteRequest.objects.get())
    assert mail.outbox[0].to == ["pakorn@example.com"]
    assert "มาลี สุขใจ" in mail.outbox[0].subject


# --- Backoffice --------------------------------------------------------------------------

def test_manager_sees_and_approves_their_site(siam_manager, other_manager, temp):
    req = send(temp, lat=13.7563, lng=100.5018, accuracy=20)
    body = siam_manager.get(URL).json()
    row = body["requests"][0]
    assert (row["number"], row["action"], row["can_decide"], row["shift"]) == (
        f"OS-{DAY.year + 543}-{req.pk:04d}", "in", True, {"start": "09:00", "end": "18:00"})
    assert row["location"] == {"lat": 13.7563, "lng": 100.5018, "accuracy": 20}
    assert body["site_locations"]["siam"] == {"lat": 13.7456, "lng": 100.534}
    assert siam_manager.get(f"{URL}summary/").json() == {"waiting": 1}
    assert other_manager.get(URL).json()["requests"] == []
    assert other_manager.post(f"{URL}{req.pk}/approve/").status_code == 404
    res = siam_manager.post(f"{URL}{req.pk}/approve/").json()["request"]
    assert (res["status"], res["decision"]["by"], res["can_decide"]) == ("approved", "ปกรณ์ มีสุข", False)
    assert siam_manager.post(f"{URL}{req.pk}/reject/", {"reason": "x"}).json()["code"] == "status_changed"


def test_reject_needs_a_reason(hr, temp):
    req = send(temp)
    res = hr.post(f"{URL}{req.pk}/reject/", {"reason": " "}, content_type="application/json")
    assert (res.status_code, res.json()["code"]) == (400, "reason_required")


def test_nobody_decides_their_own(siam_manager, hr, staff):
    me = manager_profile()
    e = make(code=me.code, kind="permanent", phone="0899999999")
    req = send(e)
    row = siam_manager.get(URL).json()["requests"][0]
    assert (row["own"], row["can_decide"]) == (True, False)
    assert siam_manager.get(f"{URL}summary/").json() == {"waiting": 0}
    assert siam_manager.post(f"{URL}{req.pk}/approve/").json()["code"] == "own_request"
    assert hr.post(f"{URL}{req.pk}/approve/").status_code == 200


# --- Phone -------------------------------------------------------------------------------

def test_phone_sends_a_request(staff):
    e = today_employee()
    c = phone(e)
    assert c.get("/api/timeclock/clock/").json()["sites"] == [{"id": "siam", "name": "สาขาสยาม"}]
    res = c.post("/api/timeclock/clock/offsite/", {"site": "siam", "action": "clock_in", "reason": REASON,
                                                  "lat": 13.75, "lng": 100.5, "accuracy": 12}, content_type="application/json")
    assert res.status_code == 201
    assert res.json()["request_no"].startswith("OS-")
    again = c.post("/api/timeclock/clock/offsite/", {"site": "siam", "action": "clock_in", "reason": REASON},
                   content_type="application/json")
    assert again.json()["code"] == "already_pending"
    short = c.post("/api/timeclock/clock/offsite/", {"site": "siam", "action": "clock_out", "reason": "สั้น"},
                   content_type="application/json")
    assert short.status_code == 400

from datetime import timedelta
from decimal import Decimal

import pytest
from django.core import mail
from django.test import Client
from django.utils import timezone

from employees.models import Employee, EmployeeSession, HourlyRate, Position, Shift, Term
from recruitment.models import Site
from recruitment.services import bangkok_today

URL = "/api/backoffice/employees/"


def today():
    return bangkok_today()


def day(n=0):
    return today() + timedelta(days=n)


def make(code="EMP-0001", phone="0812345678", site="siam", start=-10, end=20, days=("mon", "tue", "wed", "thu", "fri", "sat", "sun"), kind="temp"):
    e = Employee.objects.create(
        code=code, type=kind, first_name="มาลี", last_name="สุขใจ", phone=phone, email=f"{code}@example.com",
        site=Site.objects.get(code=site), position=Position.objects.get(code="server"), start_date=day(start),
    )
    if kind == "temp":
        Term.objects.create(employee=e, site=e.site, position=e.position, start=day(start), end=day(end),
                            rate=Decimal(65), approved_at=day(start))
    Shift.objects.create(employee=e, days=list(days), start="09:00", end="17:00", effective_from=day(start))
    return e


@pytest.fixture
def temp(staff):
    return make()


def act(client, code, name, body=None):
    return client.post(f"{URL}{code}/{name}/", body or {}, content_type="application/json")


def get(client, code="EMP-0001"):
    return client.get(f"{URL}{code}/").json()["employee"]


# --- Reading -----------------------------------------------------------------------------

def test_list_shows_status_shift_and_term(hr, temp):
    body = hr.get(URL).json()
    e = body["employees"][0]
    assert e["status"] == "active"
    assert e["shift"] == {"days": [0, 1, 2, 3, 4, 5, 6], "start": "09:00", "end": "17:00"}
    assert e["terms"][0]["rate"] == 65.0
    assert "requestExtend" in e["actions"]


@pytest.mark.parametrize(("start", "end", "expected"), [(3, 20, "upcoming"), (-30, -1, "ended"), (-1, 0, "active")])
def test_status_follows_the_term(hr, staff, start, end, expected):
    make(start=start, end=end)
    assert get(hr)["status"] == expected


def test_managers_see_only_their_sites(siam_manager, other_manager, temp):
    assert len(siam_manager.get(URL).json()["employees"]) == 1
    assert other_manager.get(URL).json()["employees"] == []
    assert other_manager.get(f"{URL}EMP-0001/").status_code == 404


def test_manager_cannot_do_hr_things(siam_manager, temp):
    assert act(siam_manager, "EMP-0001", "suspend", {"reason": "x"}).status_code == 403


# --- Shift -------------------------------------------------------------------------------

def test_new_shift_starts_tomorrow(hr, temp):
    res = act(hr, "EMP-0001", "shift", {"days": [5, 6], "start": "18:00", "end": "24:00"})
    assert res.json()["employee"]["shift"] == {"days": [5, 6], "start": "18:00", "end": "24:00"}
    assert list(temp.shifts.values_list("effective_from", flat=True)) == [day(-10), day(1)]


def test_shift_needs_a_day_and_different_times(hr, temp):
    assert act(hr, "EMP-0001", "shift", {"days": [], "start": "09:00", "end": "17:00"}).status_code == 400
    assert act(hr, "EMP-0001", "shift", {"days": [1], "start": "09:00", "end": "09:00"}).status_code == 400


# --- Extend and rehire -------------------------------------------------------------------

def test_extend_waits_for_the_site_manager(hr, siam_manager, temp):
    res = act(hr, "EMP-0001", "request", {"kind": "extend", "end": day(50).isoformat()})
    assert res.status_code == 200, res.json()
    req = res.json()["employee"]["request"]
    assert (req["start"], req["end"], req["site_id"]) == (day(21).isoformat(), day(50).isoformat(), "siam")
    assert len(temp.terms.all()) == 1
    assert siam_manager.get(f"{URL}summary/").json() == {"waiting": 1}

    e = act(siam_manager, "EMP-0001", "approve").json()["employee"]
    assert e["request"] is None
    assert e["terms"][-1]["end"] == day(50).isoformat()
    assert e["terms"][-1]["approved_by"] == "ปกรณ์ มีสุข"


def test_approval_locks_todays_rate(hr, admin_user, temp):
    act(hr, "EMP-0001", "request", {"kind": "extend", "end": day(50).isoformat()})
    HourlyRate.objects.filter(site__code="siam", position__code="server").update(rate=Decimal(70))
    assert act(admin_user, "EMP-0001", "approve").json()["employee"]["terms"][-1]["rate"] == 70.0


def test_other_manager_cannot_approve(hr, other_manager, temp):
    act(hr, "EMP-0001", "request", {"kind": "extend", "end": day(50).isoformat()})
    assert act(other_manager, "EMP-0001", "approve").status_code == 404


def test_decline_keeps_the_term_and_shows_why(hr, siam_manager, temp):
    act(hr, "EMP-0001", "request", {"kind": "extend", "end": day(50).isoformat()})
    e = act(siam_manager, "EMP-0001", "decline", {"reason": "งบไม่พอ"}).json()["employee"]
    assert e["declined"]["reason"] == "งบไม่พอ"
    assert len(e["terms"]) == 1
    # Sending another request clears it.
    e = act(hr, "EMP-0001", "request", {"kind": "extend", "end": day(40).isoformat()}).json()["employee"]
    assert e["declined"] is None


def test_extend_must_go_past_the_end(hr, temp):
    assert act(hr, "EMP-0001", "request", {"kind": "extend", "end": day(20).isoformat()}).status_code == 400


def test_rehire_after_the_term_ended(hr, siam_manager, staff):
    make(start=-40, end=-5)
    assert "requestRehire" in get(hr)["actions"]
    res = act(hr, "EMP-0001", "request", {
        "kind": "rehire", "site": "ari", "position": "cashier", "start": day(3).isoformat(), "end": day(30).isoformat(),
    })
    assert res.status_code == 200, res.json()
    e = act(siam_manager, "EMP-0001", "approve").json()["employee"]
    assert (e["site_id"], e["position_id"], e["status"]) == ("ari", "cashier", "upcoming")


def test_inactive_position_cannot_be_requested(hr, staff):
    make(start=-40, end=-5)
    Position.objects.filter(code="cashier").update(is_active=False)
    res = act(hr, "EMP-0001", "request", {
        "kind": "rehire", "site": "ari", "position": "cashier", "start": day(3).isoformat(), "end": day(30).isoformat(),
    })
    assert res.json()["code"] == "position_inactive"


def test_request_needs_a_rate(hr, staff):
    make(start=-40, end=-5)
    HourlyRate.objects.filter(site__code="ari").delete()
    res = act(hr, "EMP-0001", "request", {
        "kind": "rehire", "site": "ari", "position": "cashier", "start": day(3).isoformat(), "end": day(30).isoformat(),
    })
    assert res.json()["code"] == "no_rate"


def test_cancel_request(hr, temp):
    act(hr, "EMP-0001", "request", {"kind": "extend", "end": day(50).isoformat()})
    assert act(hr, "EMP-0001", "cancel-request").json()["employee"]["request"] is None


# --- Suspend, resume, let go -------------------------------------------------------------

def test_suspend_signs_out_and_resume(hr, temp):
    EmployeeSession.objects.create(employee=temp, token_hash="x", expires_at=timezone.now() + timedelta(days=5))
    e = act(hr, "EMP-0001", "suspend", {"reason": "สอบสวน"}).json()["employee"]
    assert e["status"] == "suspended"
    assert e["hold"]["reason"] == "สอบสวน"
    assert not EmployeeSession.objects.exists()
    assert act(hr, "EMP-0001", "resume").json()["employee"]["status"] == "active"


def test_suspend_needs_a_reason(hr, temp):
    assert act(hr, "EMP-0001", "suspend", {"reason": ""}).status_code == 400


def test_terminate_drops_the_request_and_is_final(hr, temp):
    act(hr, "EMP-0001", "request", {"kind": "extend", "end": day(50).isoformat()})
    e = act(hr, "EMP-0001", "terminate", {"reason": "ขาดงาน"}).json()["employee"]
    assert (e["status"], e["request"]) == ("terminated", None)
    assert e["actions"] == []
    assert act(hr, "EMP-0001", "resume").json()["code"] == "status_changed"


# --- Leave -------------------------------------------------------------------------------

def test_manager_records_leave(siam_manager, temp):
    e = act(siam_manager, "EMP-0001", "leave", {"type": "sick", "start": day(1).isoformat(), "end": day(2).isoformat()}).json()["employee"]
    assert e["leaves"][0]["type"] == "sick"
    assert e["leaves"][0]["by"] == "ปกรณ์ มีสุข"
    e = act(siam_manager, "EMP-0001", "cancel-leave", {"id": e["leaves"][0]["id"]}).json()["employee"]
    assert e["leaves"] == []


def test_leave_cannot_overlap(hr, temp):
    act(hr, "EMP-0001", "leave", {"type": "sick", "start": day(1).isoformat(), "end": day(3).isoformat()})
    res = act(hr, "EMP-0001", "leave", {"type": "personal", "start": day(3).isoformat(), "end": day(4).isoformat()})
    assert res.json()["code"] == "leave_overlap"


def test_temp_leave_only_inside_the_term(hr, temp):
    res = act(hr, "EMP-0001", "leave", {"type": "sick", "start": day(19).isoformat(), "end": day(22).isoformat()})
    assert res.json()["code"] == "leave_outside_term"


def test_permanent_leave_has_a_quota(hr, staff):
    make(kind="permanent")
    # ลากิจ: 3 days a year. Every day is a shift day here.
    start = max(day(1), day(1).replace(month=1, day=2)) if day(1).month == 1 else day(1)
    if (start + timedelta(days=3)).year != start.year:
        start = start.replace(year=start.year + 1, month=1, day=5)
    ok = act(hr, "EMP-0001", "leave", {"type": "personal", "start": start.isoformat(), "end": (start + timedelta(days=2)).isoformat()})
    assert ok.status_code == 200, ok.json()
    later = start + timedelta(days=3)
    res = act(hr, "EMP-0001", "leave", {"type": "personal", "start": later.isoformat(), "end": later.isoformat()})
    assert res.json()["code"] == "leave_over_quota"


# --- Permanent staff ---------------------------------------------------------------------

def new_permanent(**extra):
    return {"first_name": "สมศรี", "last_name": "ทองดี", "nickname": "ศรี", "phone": "0899990000",
            "email": "somsri@example.com", "site": "ari", "position": "cashier",
            "shift": {"days": [0, 1, 2, 3, 4], "start": "08:00", "end": "17:00"}, **extra}


def test_hr_adds_permanent_staff_and_the_pin_email_goes(hr, staff):
    res = hr.post(URL, new_permanent(), content_type="application/json")
    assert res.status_code == 201, res.json()
    e = res.json()["employee"]
    assert (e["type"], e["terms"], e["status"], e["code"]) == ("permanent", [], "active", "EMP-0004")  # skips the demo staff codes
    assert res.json()["pin_email_sent"] is True
    assert mail.outbox[0].to == ["somsri@example.com"]


def test_phone_must_be_new(hr, temp):
    res = hr.post(URL, new_permanent(phone="0812345678"), content_type="application/json")
    assert res.json()["code"] == "phone_taken"


def test_manager_cannot_add_staff(siam_manager, staff):
    assert siam_manager.post(URL, new_permanent(), content_type="application/json").status_code == 403


def test_resend_pin_only_before_a_pin_is_set(hr, temp):
    res = act(hr, "EMP-0001", "resend-pin")
    assert res.json()["pin_email_sent"] is True
    temp.pin_hash = "x"
    temp.save()
    assert act(hr, "EMP-0001", "resend-pin").status_code == 409


def test_history_records_who_did_what(hr, temp):
    act(hr, "EMP-0001", "suspend", {"reason": "สอบสวน"})
    assert get(hr)["history"][-1] == {"at": today().isoformat(), "by": "วรรณา ศรีสุข", "text": "พักงาน: สอบสวน"}


def test_signed_out_is_401(staff):
    assert Client().get(URL).status_code == 401

import secrets
from datetime import date, datetime, timedelta
from decimal import Decimal

import pytest
from django.contrib.auth.hashers import make_password
from django.test import Client
from django.utils import timezone

from accounts.models import StaffProfile
from attendance import services
from attendance.models import ClockEvent, TimeEntry
from employees import timeclock_auth
from employees.models import Employee, EmployeeSession, Position, Shift, Term
from employees.services import hash_token
from recruitment.models import Site
from recruitment.services import BANGKOK, bangkok_today
from stations import device
from stations.models import Station
from stations.services import qr_token

PIN = "482915"
EVERY_DAY = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
DAY = date(2026, 12, 14)  # a Monday


def bkk(day, hh, mm=0):
    return datetime(day.year, day.month, day.day, hh, mm, tzinfo=BANGKOK)


def make(code="EMP-0001", kind="temp", days=EVERY_DAY, start="09:00", end="18:00", phone="0812345678",
         term=(DAY - timedelta(days=30), DAY + timedelta(days=30))):
    e = Employee.objects.create(
        code=code, type=kind, first_name="มาลี", last_name="สุขใจ", phone=phone, email=f"{code}@example.com",
        site=Site.objects.get(code="siam"), position=Position.objects.get(code="server"),
        start_date=term[0], pin_hash=make_password(PIN),
    )
    if kind == "temp":
        Term.objects.create(employee=e, site=e.site, position=e.position, start=term[0], end=term[1],
                            rate=Decimal(65), approved_at=term[0])
    Shift.objects.create(employee=e, days=list(days), start=start, end=end, effective_from=term[0])
    return e


def make_station(site="siam", name="หน้าร้าน"):
    token = secrets.token_urlsafe(16)
    s = Station.objects.create(site=Site.objects.get(code=site), name=name, registered_at=timezone.now(),
                               device_token_hash=hash_token(token), created_by=StaffProfile.objects.first().user)
    return s, token


@pytest.fixture
def temp(staff):
    return make()


@pytest.fixture
def siam(staff):
    return make_station()[0]


@pytest.fixture
def ari(staff):
    return make_station("ari", "หลังร้าน")[0]


# --- Rules -------------------------------------------------------------------------------

def test_scan_clocks_in_then_out(temp, siam):
    r = services.scan(temp, siam, bkk(DAY, 8, 50))
    assert (r["kind"], r["action"], r["late_minutes"], r["shift"]) == ("success", "clock_in", None, "09:00 – 18:00")
    r = services.scan(temp, siam, bkk(DAY, 18, 5))
    assert (r["action"], r["worked_minutes"]) == ("clock_out", 9 * 60 + 15)
    entry = TimeEntry.objects.get()
    assert (entry.status, entry.work_date, entry.clock_in_method) == ("normal", DAY, "station_qr")


@pytest.mark.parametrize(("minute", "late"), [(15, None), (16, 16)])
def test_late_after_the_sites_threshold(temp, siam, minute, late):
    assert services.scan(temp, siam, bkk(DAY, 9, minute))["late_minutes"] == late


def test_threshold_is_per_site(temp, siam):
    Site.objects.filter(code="siam").update(late_after_minutes=5)
    siam.refresh_from_db()
    assert services.scan(temp, siam, bkk(DAY, 9, 6))["late_minutes"] == 6


def test_same_scan_within_a_minute_changes_nothing(temp, siam):
    services.scan(temp, siam, bkk(DAY, 9, 0))
    r = services.scan(temp, siam, bkk(DAY, 9, 0, ) + timedelta(seconds=40))
    assert (r["kind"], r["action"]) == ("duplicate", "clock_in")
    assert services.scan(temp, siam, bkk(DAY, 9, 2))["action"] == "clock_out"


def test_temp_without_a_shift_today_is_refused(staff, siam):
    e = make(days=["sat"])
    with pytest.raises(services.ClockError) as err:
        services.scan(e, siam, bkk(DAY, 9))
    assert err.value.detail["code"] == "no_shift"
    assert not TimeEntry.objects.exists()


def test_temp_outside_the_term_is_refused(staff, siam):
    e = make(term=(DAY + timedelta(days=1), DAY + timedelta(days=20)))
    with pytest.raises(services.ClockError):
        services.scan(e, siam, bkk(DAY, 9))


def test_permanent_day_off_waits_for_approval(staff, siam):
    e = make(kind="permanent", days=["sat"])
    r = services.scan(e, siam, bkk(DAY, 10))
    assert r["no_shift"] is True
    services.scan(e, siam, bkk(DAY, 14))
    entry = TimeEntry.objects.get()
    assert (entry.status, entry.flags) == ("pending_approval", ["no_shift"])
    assert services.counted_minutes(e, DAY, DAY) == 0


def test_suspended_cannot_clock_in(temp, siam):
    temp.hold, temp.hold_at = "suspended", DAY
    temp.save()
    with pytest.raises(services.ClockError) as err:
        services.scan(temp, siam, bkk(DAY, 9))
    assert err.value.detail["code"] == "not_allowed"


def test_scanning_at_another_site_switches(temp, siam, ari):
    services.scan(temp, siam, bkk(DAY, 9))
    r = services.scan(temp, ari, bkk(DAY, 13))
    assert (r["kind"], r["closed_site_name"], r["closed_worked_minutes"]) == ("site_switch", "สาขาสยาม", 240)
    a, b = TimeEntry.objects.order_by("clock_in_at")
    assert (a.status, a.clock_out_method, a.flags) == ("normal", "site_switch", ["site_switch_without_clock_out"])
    assert (b.site.code, b.clock_out_at, b.clock_in_method) == ("ari", None, "site_switch")
    assert services.scan(temp, ari, bkk(DAY, 18))["action"] == "clock_out"


def test_overnight_shift_belongs_to_the_day_it_started(staff, siam):
    e = make(start="22:00", end="06:00", days=["mon"])
    services.scan(e, siam, bkk(DAY, 21, 50))
    # 01:00 Tuesday: Tuesday is not a shift day, but Monday's shift is still running.
    r = services.scan(e, siam, bkk(DAY + timedelta(days=1), 6, 10))
    assert r["worked_minutes"] == 8 * 60 + 20
    assert TimeEntry.objects.get().work_date == DAY


def test_clock_in_after_midnight_during_last_nights_shift(staff, siam):
    e = make(start="18:00", end="24:00", days=["mon"])
    assert services.scan(e, siam, bkk(DAY, 23, 59))["late_minutes"] == 5 * 60 + 59
    assert services.scan(e, siam, bkk(DAY + timedelta(days=1), 0, 30))["action"] == "clock_out"


def test_only_the_first_clock_in_of_the_shift_is_late(temp, siam):
    services.scan(temp, siam, bkk(DAY, 9))
    services.scan(temp, siam, bkk(DAY, 12))
    assert services.scan(temp, siam, bkk(DAY, 13))["late_minutes"] is None


def test_breaks_are_not_counted(temp, siam):
    services.scan(temp, siam, bkk(DAY, 9))
    services.phone_break(temp, True, bkk(DAY, 12))
    with pytest.raises(services.ClockError):
        services.phone_break(temp, True, bkk(DAY, 12, 5))
    services.phone_break(temp, False, bkk(DAY, 12, 45))
    services.scan(temp, siam, bkk(DAY, 18))
    assert services.counted_minutes(temp, DAY, DAY) == 9 * 60 - 45


def test_clocking_out_on_a_break_ends_it(temp, siam):
    services.scan(temp, siam, bkk(DAY, 9))
    services.phone_break(temp, True, bkk(DAY, 17, 30))
    assert services.scan(temp, siam, bkk(DAY, 18))["worked_minutes"] == 8 * 60 + 30


def test_open_entry_closes_four_hours_after_the_shift(temp, siam):
    services.scan(temp, siam, bkk(DAY, 9))
    assert services.close_overdue(bkk(DAY, 22)) == 0
    assert services.close_overdue(bkk(DAY, 22, 1)) == 1
    entry = TimeEntry.objects.get()
    assert (entry.status, entry.clock_out_at) == ("auto_closed", None)
    # The next scan starts a new day instead of clocking out.
    assert services.scan(temp, siam, bkk(DAY + timedelta(days=1), 9))["action"] == "clock_in"


def test_station_buttons(temp, siam):
    assert services.station_action(temp, siam, "clock_in", bkk(DAY, 9))["late"] is False
    with pytest.raises(services.ClockError):
        services.station_action(temp, siam, "clock_in", bkk(DAY, 9, 1))
    services.station_action(temp, siam, "break_start", bkk(DAY, 12))
    services.station_action(temp, siam, "break_end", bkk(DAY, 12, 30))
    services.station_action(temp, siam, "clock_out", bkk(DAY, 18))
    assert services.counted_minutes(temp, DAY, DAY) == 8 * 60 + 30
    assert set(ClockEvent.objects.values_list("via", flat=True)) == {"code"}
    with pytest.raises(services.ClockError) as err:
        services.station_action(temp, siam, "clock_out", bkk(DAY, 18, 1))
    assert err.value.detail["code"] == "not_working"


def test_history_groups_by_day(temp, siam, ari):
    services.scan(temp, siam, bkk(DAY, 9, 20))
    services.scan(temp, ari, bkk(DAY, 13))
    services.scan(temp, ari, bkk(DAY, 18))
    services.scan(temp, siam, bkk(DAY + timedelta(days=1), 9))
    days = services.history(temp, DAY, now=bkk(DAY + timedelta(days=1), 10))
    assert [d["status"] for d in days] == ["open", "normal"]
    first = days[1]
    assert [(s["site_name"], s["in"], s["out"], s["late"]) for s in first["segments"]] == [
        ("สาขาสยาม", "09:20", "13:00", True), ("สาขาอารีย์", "13:00", "18:00", False)]
    assert first["worked_minutes"] == 8 * 60 + 40
    assert days[0]["worked_minutes"] is None


def test_months_go_back_to_the_start(staff):
    e = make(term=(date(2026, 10, 20), date(2027, 1, 31)))
    assert [m["value"] for m in services.months(e, date(2026, 12, 15))] == ["2026-12", "2026-11", "2026-10"]
    assert services.months(e, date(2026, 12, 15))[0]["label"] == "ธันวาคม 2569"


# --- Phone API ---------------------------------------------------------------------------

def phone(e):
    c = Client()
    token = secrets.token_urlsafe(16)
    EmployeeSession.objects.create(employee=e, token_hash=hash_token(token), expires_at=timezone.now() + timedelta(days=1))
    c.cookies[timeclock_auth.COOKIE] = token
    return c


def today_employee(**kw):
    today = bangkok_today()
    return make(term=(today - timedelta(days=5), today + timedelta(days=5)), start="00:00", end="24:00", **kw)


def test_phone_scans_and_takes_a_break(staff):
    e = today_employee()
    station, _ = make_station()
    c = phone(e)
    assert c.get("/api/timeclock/clock/").json()["status"] == "off_duty"
    r = c.post("/api/timeclock/clock/scan/", {"token": qr_token(station)}, content_type="application/json").json()
    assert (r["kind"], r["action"], r["site_name"]) == ("success", "clock_in", "สาขาสยาม")
    now = c.post("/api/timeclock/clock/break/start/").json()
    assert now["status"] == "on_break"
    assert now["break"]["started_at"]
    assert now["clock_in"]["site_name"] == "สาขาสยาม"
    assert now["shift"] == {"site_name": "สาขาสยาม", "start": "00:00", "end": "24:00"}
    assert c.post("/api/timeclock/clock/break/start/").json()["code"] == "on_break"
    assert c.post("/api/timeclock/clock/break/end/").json()["status"] == "on_duty"


def test_phone_scan_errors(staff):
    e = today_employee()
    station, _ = make_station()
    c = phone(e)
    assert c.post("/api/timeclock/clock/scan/", {"token": "x"}, content_type="application/json").json()["code"] == "qr_invalid"
    station.revoked_at = timezone.now()
    station.save()
    res = c.post("/api/timeclock/clock/scan/", {"token": qr_token(station)}, content_type="application/json")
    assert (res.status_code, res.json()["code"]) == (400, "station_revoked")


def test_phone_history(staff):
    e = today_employee()
    station, _ = make_station()
    c = phone(e)
    c.post("/api/timeclock/clock/scan/", {"token": qr_token(station)}, content_type="application/json")
    body = c.get("/api/timeclock/clock/history/").json()
    assert body["month"] == bangkok_today().strftime("%Y-%m")
    assert body["days"][0]["status"] == "open"
    assert set(body["totals"]) == {"week_minutes", "month_minutes"}


def test_phone_needs_a_session(staff):
    assert Client().get("/api/timeclock/clock/").status_code in (401, 403)


# --- Station API -------------------------------------------------------------------------

def station_client(site="siam"):
    s, token = make_station(site)
    c = Client()
    c.cookies[device.COOKIE] = token
    return s, c


def post(c, path, data):
    return c.post(f"/api/timeclock/station/{path}/", data, content_type="application/json")


def test_keypad_code_pin_then_button(staff):
    e = today_employee()
    _, c = station_client()
    assert post(c, "keypad/lookup", {"code": "0001"}).json() == {"name": "มาลี สุขใจ", "code": "EMP-0001"}
    assert post(c, "keypad/lookup", {"code": "9999"}).json()["code"] == "code_not_found"
    wrong = post(c, "keypad/pin", {"code": "0001", "pin": "000000"})
    assert (wrong.status_code, wrong.json()["attempts_left"]) == (400, 4)
    ok = post(c, "keypad/pin", {"code": "EMP-0001", "pin": PIN}).json()
    assert ok["status"] == "off_duty"
    done = post(c, "keypad/action", {"ticket": ok["ticket"], "action": "clock_in"}).json()
    assert done["action"] == "clock_in"
    assert services.open_entry(e).clock_in_method == "station_code"
    feed = c.get("/api/timeclock/station/feed/").json()["events"]
    assert (feed[0]["name"], feed[0]["action"], feed[0]["via"]) == ("มาลี สุขใจ", "clock_in", "code")


def test_keypad_locks_after_five_wrong_pins(staff):
    today_employee()
    _, c = station_client()
    for _ in range(4):
        post(c, "keypad/pin", {"code": "0001", "pin": "000000"})
    res = post(c, "keypad/pin", {"code": "0001", "pin": "000000"})
    assert (res.status_code, res.json()["code"]) == (423, "locked")
    assert post(c, "keypad/pin", {"code": "0001", "pin": PIN}).status_code == 423


def test_ticket_only_works_at_its_station(staff):
    today_employee()
    _, c = station_client()
    _, other = station_client("ari")
    ticket = post(c, "keypad/pin", {"code": "0001", "pin": PIN}).json()["ticket"]
    assert post(other, "keypad/action", {"ticket": ticket, "action": "clock_in"}).json()["code"] == "ticket_expired"


def test_feed_shows_only_this_site(staff):
    e = today_employee()
    siam_station, c = station_client()
    ari_station, other = station_client("ari")
    services.scan(e, siam_station)
    assert len(c.get("/api/timeclock/station/feed/").json()["events"]) == 1
    assert other.get("/api/timeclock/station/feed/").json()["events"] == []


def test_keypad_needs_a_registered_station(staff):
    today_employee()
    assert post(Client(), "keypad/lookup", {"code": "0001"}).json()["code"] == "not_registered"

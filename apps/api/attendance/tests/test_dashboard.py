from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model

from attendance import services
from attendance.tests.test_attendance import DAY, bkk, make, make_station
from employees.models import Leave

URL = "/api/backoffice/dashboard/"


@pytest.fixture
def at(monkeypatch):
    def pin(when):
        monkeypatch.setattr("django.utils.timezone.now", lambda: when)
        monkeypatch.setattr("attendance.dashboard.bangkok_today", lambda: when.date())
    pin(bkk(DAY, 10, 42))
    return pin


def rows(client, **query):
    res = client.get(URL, query)
    assert res.status_code == 200, res.json()
    return {r["code"]: r for r in res.json()["entries"]}


def test_where_everyone_stands_today(hr, at):
    siam = make_station()[0]
    on_time, late, away, sick = (make(code=f"EMP-001{i}", phone=f"081234567{i}") for i in range(1, 5))
    services.scan(on_time, siam, bkk(DAY, 8, 55))
    services.scan(late, siam, bkk(DAY, 9, 20))
    Leave.objects.create(employee=sick, type="sick", start=DAY, end=DAY, by=get_user_model().objects.first(), at=DAY)
    r = rows(hr, date=DAY.isoformat())
    assert {c: x["status"] for c, x in r.items()} == {
        on_time.code: "working", late.code: "late", away.code: "not_arrived", sick.code: "on_leave",
    }
    assert (r[on_time.code]["clock_in"], r[on_time.code]["shift"], r[sick.code]["leave"]) == ("08:55", "09:00–18:00", "sick")


def test_a_day_that_is_over(hr, at):
    siam = make_station()[0]
    came, absent = make(code="EMP-0011", phone="0812345671"), make(code="EMP-0012", phone="0812345672")
    services.scan(came, siam, bkk(DAY, 8, 55))
    services.scan(came, siam, bkk(DAY, 18, 2))
    at(bkk(DAY + timedelta(days=1), 9))
    r = rows(hr, date=DAY.isoformat())
    assert (r[came.code]["status"], r[came.code]["clock_out"], r[absent.code]["status"]) == ("clocked_out", "18:02", "not_arrived")


def test_no_future_days_and_managers_see_their_sites(hr, siam_manager, other_manager, at):
    make(code="EMP-0011")
    assert hr.get(URL, {"date": (DAY + timedelta(days=1)).isoformat()}).json()["code"] == "invalid_date"
    assert list(rows(siam_manager)) == ["EMP-0011"]
    assert rows(other_manager) == {}
    assert rows(hr, site="ari") == {}
    assert list(rows(hr, site="siam")) == ["EMP-0011"]

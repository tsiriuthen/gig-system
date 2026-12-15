from datetime import date
from decimal import Decimal

import pytest

from attendance import payroll
from attendance.models import TimeEntry
from attendance.tests.test_attendance import bkk, make
from employees.models import Term

URL = "/api/backoffice/payroll/"
NOV = "2026-11"


@pytest.fixture
def today(monkeypatch):
    def pin(d):
        monkeypatch.setattr("attendance.payroll.bangkok_today", lambda: d)
    pin(date(2026, 12, 5))
    return pin


def entry(e, day, start=(9, 0), end=(17, 0), status="edited"):
    return TimeEntry.objects.create(
        employee=e, site=e.site, work_date=day, clock_in_at=bkk(day, *start), clock_in_method="station_qr",
        clock_out_at=bkk(day, *end), clock_out_method="station_qr", close_by=bkk(day, 23), status=status,
    )


def nov(code="EMP-0011", phone="0812345671", end=date(2026, 11, 30)):
    return make(code=code, phone=phone, term=(date(2026, 11, 1), end))


def post(client, path, body):
    return client.post(f"{URL}{path}", body, content_type="application/json")


def test_wage_is_hours_times_rate_to_the_satang():
    assert payroll.wage_of(55 * 60 + 30, Decimal(64)) == Decimal("3552.00")
    assert payroll.wage_of(48 * 60 + 15, Decimal(65)) == Decimal("3136.25")


def test_approving_locks_only_that_persons_month(admin_user, today):
    a, b = nov(), nov("EMP-0012", "0812345672")
    entry(a, date(2026, 11, 2))
    other = entry(b, date(2026, 11, 2))
    data = post(admin_user, "approve/", {"code": a.code, "month": NOV, "minutes": 480}).json()
    doc = data["approvals"][0]
    assert (doc["doc_no"], doc["minutes"], doc["wage"]) == ("PAY-2026-11-0001", 480, "520.00")
    assert admin_user.get("/api/backoffice/time-entries/").json()["locked_months"] == {a.code: [NOV]}
    locked = TimeEntry.objects.get(employee=a)
    body = {"in": "09:00", "out": "16:00", "reason": "ทดสอบ"}
    assert admin_user.post(f"/api/backoffice/time-entries/{locked.pk}/edit/", body, content_type="application/json").json()["code"] == "locked"
    assert admin_user.post(f"/api/backoffice/time-entries/{other.pk}/edit/", body, content_type="application/json").status_code == 200
    assert post(admin_user, "approve/", {"code": a.code, "month": NOV}).json()["code"] == "status_changed"


def test_entries_to_adjust_block_approval(admin_user, today):
    a = nov()
    entry(a, date(2026, 11, 2), status="normal")
    assert post(admin_user, "approve/", {"code": a.code, "month": NOV}).json()["code"] == "not_ready"


def test_a_month_is_approved_once_the_term_or_month_is_over(admin_user, today):
    early = nov(end=date(2026, 12, 3))
    Term.objects.filter(employee=early).update(start=date(2026, 12, 1))
    late = nov("EMP-0012", "0812345672", end=date(2026, 12, 31))
    Term.objects.filter(employee=late).update(start=date(2026, 12, 1))
    entry(early, date(2026, 12, 2))
    entry(late, date(2026, 12, 2))
    assert post(admin_user, "approve/", {"code": early.code, "month": "2026-12"}).status_code == 201
    assert post(admin_user, "approve/", {"code": late.code, "month": "2026-12"}).json()["code"] == "not_ready"
    today(date(2027, 1, 1))
    assert post(admin_user, "approve/", {"code": late.code, "month": "2026-12"}).status_code == 201


def test_who_sees_and_approves(hr, siam_manager, other_manager, today):
    a = nov()
    entry(a, date(2026, 11, 2))
    assert hr.get(URL).status_code == 403
    assert hr.get(f"{URL}summary/").json() == {"waiting": 0}
    assert post(other_manager, "approve/", {"code": a.code, "month": NOV}).status_code == 404
    assert siam_manager.get(f"{URL}summary/").json() == {"waiting": 1}
    assert post(siam_manager, "approve/", {"code": a.code, "month": NOV}).status_code == 201
    assert other_manager.get(URL).json()["approvals"] == []
    assert post(siam_manager, "revoke/", {"code": a.code, "month": NOV, "reason": "ผิด"}).status_code == 403


def test_revoking_needs_a_reason_and_a_new_approval_gets_a_new_number(admin_user, today):
    a = nov()
    entry(a, date(2026, 11, 2))
    post(admin_user, "approve/", {"code": a.code, "month": NOV})
    assert "reason" in post(admin_user, "revoke/", {"code": a.code, "month": NOV, "reason": " "}).json()
    data = post(admin_user, "revoke/", {"code": a.code, "month": NOV, "reason": "อนุมัติผิดคน"}).json()
    assert data["approvals"][0]["revoked"]["reason"] == "อนุมัติผิดคน"
    data = post(admin_user, "approve/", {"code": a.code, "month": NOV}).json()
    assert [x["doc_no"] for x in data["approvals"]] == ["PAY-2026-11-0001", "PAY-2026-11-0002"]

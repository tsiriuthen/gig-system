from datetime import date

import pytest

from attendance.tests.test_attendance import DAY, bkk, make
from attendance.tests.test_payroll import entry
from recruitment.models import Site

URL = "/api/backoffice/reports/"


@pytest.fixture
def no_closing(monkeypatch):
    monkeypatch.setattr("attendance.services.close_overdue", lambda *a, **k: 0)


def get(client, start, end):
    return client.get(URL, {"from": start, "to": end})


def test_entries_in_the_range_with_the_times_as_clocked(hr, no_closing):
    e = make(code="EMP-0011")
    x = entry(e, date(2026, 11, 3), start=(10, 0), end=(16, 0))
    x.original_in_at, x.original_out_at = bkk(date(2026, 11, 3), 9, 58), bkk(date(2026, 11, 3), 16, 6)
    x.save()
    entry(e, date(2026, 12, 1))
    data = get(hr, "2026-11-01", "2026-11-30").json()
    assert [r["date"] for r in data["entries"]] == ["2026-11-03"]
    r = data["entries"][0]
    assert (r["in"], r["out"], r["original"]) == ("10:00", "16:00", {"in": "09:58", "out": "16:06"})
    assert data["late_thresholds"]["ari"] == Site.objects.get(code="ari").late_after_minutes


def test_a_bad_range_is_refused(hr):
    assert get(hr, "2026-11-30", "2026-11-01").json()["code"] == "invalid_range"
    assert get(hr, "2025-01-01", "2026-11-30").status_code == 400
    assert hr.get(URL).status_code == 400
    assert get(hr, "2025-12-01", "2026-11-30").status_code == 200


def test_managers_see_their_sites(siam_manager, other_manager, no_closing):
    entry(make(code="EMP-0011"), DAY)
    assert len(get(siam_manager, DAY.isoformat(), DAY.isoformat()).json()["entries"]) == 1
    assert get(other_manager, DAY.isoformat(), DAY.isoformat()).json()["entries"] == []

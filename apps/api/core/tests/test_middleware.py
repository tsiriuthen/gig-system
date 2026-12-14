from django.test import Client


def test_api_answers_are_not_cached(db):
    res = Client().get("/api/timeclock/station/me/")
    assert res.status_code == 401
    assert res["Cache-Control"] == "no-store"

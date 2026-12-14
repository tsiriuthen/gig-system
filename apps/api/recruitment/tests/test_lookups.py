def test_sites_lists_only_hiring_sites(client, sites):
    sites.filter(code="pattaya").update(is_hiring=False)
    res = client.get("/api/recruit/sites/")
    assert res.status_code == 200
    body = res.json()
    assert body[0] == {"id": "siam", "name": "สาขาสยาม", "area": "ปทุมวัน กรุงเทพฯ"}
    assert "pattaya" not in [s["id"] for s in body]
    assert len(body) == 7


def test_address_returns_the_nested_tree(client, address, django_assert_max_num_queries):
    with django_assert_max_num_queries(3):
        res = client.get("/api/recruit/address/")
    assert res.status_code == 200
    assert "no-cache" in res["Cache-Control"]
    provinces = res.json()
    assert len(provinces) == 77
    bangkok = next(p for p in provinces if p["id"] == "10")
    pathumwan = next(d for d in bangkok["districts"] if d["id"] == "1007")
    assert {"id": "100701", "name": "รองเมือง", "zipcode": "10330"} in pathumwan["subdistricts"]


def test_address_answers_304_until_the_list_changes(client, address):
    from recruitment.models import Subdistrict

    etag = client.get("/api/recruit/address/")["ETag"]
    again = client.get("/api/recruit/address/", HTTP_IF_NONE_MATCH=etag)
    assert again.status_code == 304
    assert again.content == b""

    Subdistrict.objects.filter(code="100701").update(zipcode="10331")
    changed = client.get("/api/recruit/address/", HTTP_IF_NONE_MATCH=etag)
    assert changed.status_code == 200
    assert changed["ETag"] != etag


def test_address_has_every_district_and_subdistrict(client, address):
    provinces = client.get("/api/recruit/address/").json()
    districts = [d for p in provinces for d in p["districts"]]
    subdistricts = [s for d in districts for s in d["subdistricts"]]
    assert len(districts) == 928
    assert len(subdistricts) == 7436
    # Codes nest: a district starts with its province code, a subdistrict with its district code.
    assert all(d["id"].startswith(p["id"]) for p in provinces for d in p["districts"])
    assert all(s["id"].startswith(d["id"]) for d in districts for s in d["subdistricts"])
    chiang_mai = next(p for p in provinces if p["id"] == "50")
    assert chiang_mai["name"] == "เชียงใหม่"
    assert {"id": "104703", "name": "บางนาใต้", "zipcode": "10260"} in next(d for d in districts if d["id"] == "1047")["subdistricts"]


def test_load_address_is_safe_to_run_twice(address):
    from django.core.management import call_command

    from recruitment.models import District, Province, Subdistrict

    call_command("load_address", verbosity=0)
    assert (Province.objects.count(), District.objects.count(), Subdistrict.objects.count()) == (77, 928, 7436)

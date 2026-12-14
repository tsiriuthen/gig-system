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
    assert "max-age=86400" in res["Cache-Control"]
    provinces = res.json()
    assert len(provinces) == 77
    bangkok = next(p for p in provinces if p["id"] == "10")
    pathumwan = next(d for d in bangkok["districts"] if d["id"] == "1007")
    assert {"id": "100701", "name": "รองเมือง", "zipcode": "10330"} in pathumwan["subdistricts"]


def test_load_address_is_safe_to_run_twice(address):
    from django.core.management import call_command

    from recruitment.models import Province, Subdistrict

    call_command("load_address", verbosity=0)
    assert Province.objects.count() == 77
    assert Subdistrict.objects.filter(code="100701").count() == 1

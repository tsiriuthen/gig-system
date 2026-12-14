"""Build recruitment/fixtures/thai_address.json from kongvut/thai-province-data.

Source (MIT, data from the Department of Provincial Administration and Thailand Post):
    https://github.com/kongvut/thai-province-data/tree/master/api/latest

Download province.json, district.json and sub_district.json into one folder, then:
    python scripts/build_thai_address.py <that folder>

Codes are the DOPA ones: district ids are 4 digits and subdistrict ids 6. The source
numbers provinces 1-77, so the 2-digit province code is taken from its districts.
Districts with no subdistricts (local-government entries, not real districts) are left out.
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "recruitment" / "fixtures" / "thai_address.json"


def main(src: Path) -> None:
    def read(name):
        return json.loads((src / name).read_text(encoding="utf-8"))

    provinces, districts, subdistricts = read("province.json"), read("district.json"), read("sub_district.json")

    subs_by_district = defaultdict(list)
    for s in subdistricts:
        if s.get("deleted_at"):
            continue
        subs_by_district[s["district_id"]].append(
            {"id": str(s["id"]), "name": s["name"]["th"], "zipcode": f"{s['zip_code']:05d}"}
        )

    districts_by_province = defaultdict(list)
    for d in districts:
        if d.get("deleted_at") or not subs_by_district[d["id"]]:
            continue
        districts_by_province[d["province_id"]].append(
            {
                "id": str(d["id"]),
                "name": d["name"]["th"],
                "subdistricts": sorted(subs_by_district[d["id"]], key=lambda s: s["id"]),
            }
        )

    tree = []
    for p in provinces:
        ds = sorted(districts_by_province[p["id"]], key=lambda d: d["id"])
        codes = {d["id"][:2] for d in ds}
        if len(codes) != 1:
            sys.exit(f"Province {p['name']['th']} has districts under codes {codes}")
        tree.append({"id": codes.pop(), "name": p["name"]["th"], "districts": ds})
    tree.sort(key=lambda p: p["id"])

    # One province per line: small enough to load fast, readable enough to diff.
    lines = ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in tree)
    OUT.write_text(f"[\n{lines}\n]\n", encoding="utf-8")
    counts = (len(tree), sum(len(p["districts"]) for p in tree), sum(len(d["subdistricts"]) for p in tree for d in p["districts"]))
    print(f"Wrote {OUT.name}: {counts[0]} provinces, {counts[1]} districts, {counts[2]} subdistricts")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))

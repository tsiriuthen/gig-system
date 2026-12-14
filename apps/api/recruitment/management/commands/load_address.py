import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from recruitment.models import District, Province, Subdistrict

DEFAULT = Path(__file__).resolve().parents[2] / "fixtures" / "thai_address.json"


class Command(BaseCommand):
    help = (
        "Load provinces, districts and subdistricts from a JSON file shaped like "
        "[{id, name, districts: [{id, name, subdistricts: [{id, name, zipcode}]}]}]. "
        "Without a path, loads every province, district and subdistrict in Thailand "
        "(fixtures/thai_address.json). Existing codes are updated, so it is safe to run again."
    )

    def add_arguments(self, parser):
        parser.add_argument("path", nargs="?", default=str(DEFAULT))

    @transaction.atomic
    def handle(self, path, **options):
        try:
            data = json.loads(Path(path).read_text(encoding="utf-8"))
        except (OSError, ValueError) as error:
            raise CommandError(f"Cannot read {path}: {error}") from error

        provinces, districts, subdistricts = [], [], []
        for p in data:
            provinces.append(Province(code=p["id"], name=p["name"]))
            for d in p.get("districts", []):
                districts.append(District(code=d["id"], name=d["name"], province_id=p["id"]))
                for s in d.get("subdistricts", []):
                    subdistricts.append(
                        Subdistrict(code=s["id"], name=s["name"], zipcode=s["zipcode"], district_id=d["id"])
                    )

        def upsert(model, rows, fields):
            model.objects.bulk_create(
                rows, batch_size=500, update_conflicts=True, unique_fields=["code"], update_fields=fields
            )

        upsert(Province, provinces, ["name"])
        upsert(District, districts, ["name", "province"])
        upsert(Subdistrict, subdistricts, ["name", "zipcode", "district"])
        self.stdout.write(
            self.style.SUCCESS(
                f"Loaded {len(provinces)} provinces, {len(districts)} districts, {len(subdistricts)} subdistricts"
            )
        )

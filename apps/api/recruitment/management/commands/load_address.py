import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from recruitment.models import District, Province, Subdistrict

SAMPLE = Path(__file__).resolve().parents[2] / "fixtures" / "sample_address.json"


class Command(BaseCommand):
    help = (
        "Load provinces, districts and subdistricts from a JSON file shaped like "
        "[{id, name, districts: [{id, name, subdistricts: [{id, name, zipcode}]}]}]. "
        "Without a path, loads the sample: all 77 provinces, districts for 4 of them."
    )

    def add_arguments(self, parser):
        parser.add_argument("path", nargs="?", default=str(SAMPLE))

    @transaction.atomic
    def handle(self, path, **options):
        try:
            provinces = json.loads(Path(path).read_text(encoding="utf-8"))
        except (OSError, ValueError) as error:
            raise CommandError(f"Cannot read {path}: {error}") from error

        counts = [0, 0, 0]
        for p in provinces:
            province, _ = Province.objects.update_or_create(code=p["id"], defaults={"name": p["name"]})
            counts[0] += 1
            for d in p.get("districts", []):
                district, _ = District.objects.update_or_create(
                    code=d["id"], defaults={"name": d["name"], "province": province}
                )
                counts[1] += 1
                for s in d.get("subdistricts", []):
                    Subdistrict.objects.update_or_create(
                        code=s["id"], defaults={"name": s["name"], "zipcode": s["zipcode"], "district": district}
                    )
                    counts[2] += 1
        self.stdout.write(
            self.style.SUCCESS(f"Loaded {counts[0]} provinces, {counts[1]} districts, {counts[2]} subdistricts")
        )

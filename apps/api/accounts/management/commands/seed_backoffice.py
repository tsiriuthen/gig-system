from datetime import date
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import StaffProfile
from employees.models import HourlyRate, Position
from recruitment.models import Site

# Demo accounts, the same people as the backoffice sample data.
# (code, first name, last name, email, role, managed site codes)
STAFF = [
    ("EMP-0001", "ธนา", "ผู้ดูแล", "thana@example.com", "admin", []),
    ("EMP-0002", "วรรณา", "ศรีสุข", "wanna@example.com", "hr", []),
    ("EMP-0003", "ปกรณ์", "มีสุข", "pakorn@example.com", "manager", ["siam", "ari"]),
    ("EMP-0005", "อรุณี", "แก้วใส", "arunee@example.com", "manager", ["rangsit", "nonthaburi", "bangna"]),
]

POSITIONS = [("server", "พนักงานเสิร์ฟ"), ("cashier", "แคชเชียร์"), ("kitchen", "ผู้ช่วยครัว"), ("host", "พนักงานต้อนรับ")]
BASE_RATE = {"server": 65, "cashier": 70, "kitchen": 62, "host": 68}
RATES_FROM = date(2026, 1, 1)

# Dev only: meets the password rules (10+ characters, letters and digits).
DEMO_PASSWORD = "gig-demo-2026"


class Command(BaseCommand):
    help = "Demo backoffice accounts, positions and hourly rates for local development. Safe to run again."

    def add_arguments(self, parser):
        parser.add_argument("--password", default=DEMO_PASSWORD, help="Password for every demo account")

    @transaction.atomic
    def handle(self, *args, password, **options):
        if not settings.DEBUG:
            raise CommandError("Demo accounts are for development: run with DEBUG=True.")
        User = get_user_model()
        sites = {s.code: s for s in Site.objects.all()}
        if not sites:
            raise CommandError("No sites yet: run `manage.py loaddata sample_sites` first.")

        for code, first, last, email, role, managed in STAFF:
            user, _ = User.objects.update_or_create(
                username=email, defaults={"email": email, "first_name": first, "last_name": last, "is_active": True}
            )
            user.set_password(password)
            user.save()
            profile, _ = StaffProfile.objects.update_or_create(
                user=user, defaults={"code": code, "role": role, "failed_logins": 0, "locked_until": None}
            )
            profile.sites.set([sites[c] for c in managed if c in sites])

        for code, name in POSITIONS:
            Position.objects.update_or_create(code=code, defaults={"name": name, "is_active": True})
        positions = {p.code: p for p in Position.objects.filter(code__in=BASE_RATE)}
        for i, site in enumerate(sites.values()):
            for code, rate in BASE_RATE.items():
                HourlyRate.objects.get_or_create(
                    site=site, position=positions[code], effective_from=RATES_FROM,
                    defaults={"rate": Decimal(rate + (i % 3) * 3)},
                )

        self.stdout.write(self.style.SUCCESS(
            f"{len(STAFF)} accounts, {len(POSITIONS)} positions, rates for {len(sites)} sites."
        ))

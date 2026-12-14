from django.core.management.base import BaseCommand

from attendance.services import close_overdue


class Command(BaseCommand):
    help = "Closes entries still open 4 hours after their shift ended (run every 15 minutes)."

    def handle(self, *args, **options):
        self.stdout.write(f"Closed {close_overdue()} entries.")

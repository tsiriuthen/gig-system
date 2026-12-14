from django.conf import settings
from django.db import models


class StaffProfile(models.Model):
    """A backoffice login: Django's User for the password, plus role, sites and lockout.

    Every account belongs to a permanent employee (settings.md), so it carries that employee's code.
    """

    class Role(models.TextChoices):
        ADMIN = "admin", "แอดมินระบบ"
        HR = "hr", "HR"
        MANAGER = "manager", "ผู้บริหารสถานที่"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="staff")
    code = models.CharField(max_length=20, unique=True, help_text="Employee code, e.g. EMP-0002")
    role = models.CharField(max_length=10, choices=Role.choices)
    # Managers see and approve only for these sites. Admins and HR work with every site.
    sites = models.ManyToManyField("recruitment.Site", blank=True, related_name="managers")

    failed_logins = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.code} {self.name}"

    @property
    def name(self):
        return self.user.get_full_name() or self.user.email

    def manages(self, site) -> bool:
        return self.role == self.Role.MANAGER and self.sites.filter(pk=site.pk).exists()

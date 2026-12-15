"""Pay for temporary staff (backoffice/payroll.md), mounted at /api/backoffice/payroll/.

Site managers see and approve their sites' staff, admins everyone; HR does not see this page.
"""

from calendar import monthrange
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from accounts.authentication import IsBackofficeUser, staff
from accounts.models import StaffProfile
from attendance import entries, services
from attendance.models import PayApproval, TimeEntry
from employees.models import Employee, Position
from recruitment.services import BANGKOK, bangkok_today

Role, Status = StaffProfile.Role, TimeEntry.Status
CENT = Decimal("0.01")
# Months the menu number looks back over.
BADGE_MONTHS = 3


class NoHR(IsBackofficeUser):
    """Site managers and admins (dashboard.md: HR does not see the pay menu)."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        if staff(request).role == Role.HR:
            raise PermissionDenied("HR ไม่เห็นเมนูค่าแรง")
        return True


def _bad(code: str, detail: str, http_status=status.HTTP_409_CONFLICT):
    return Response({"code": code, "detail": detail}, status=http_status)


def month_range(month: str) -> tuple[date, date]:
    y, m = map(int, month.split("-"))
    return date(y, m, 1), date(y, m, monthrange(y, m)[1])


def add_month(month: str, n: int) -> str:
    y, m = map(int, month.split("-"))
    i = y * 12 + m - 1 + n
    return f"{i // 12:04d}-{i % 12 + 1:02d}"


def wage_of(minutes: int, rate: Decimal) -> Decimal:
    """Minutes × rate per hour, to the satang, not rounded further (R15-Q4)."""
    return (Decimal(minutes) * rate / 60).quantize(CENT, rounding=ROUND_HALF_UP)


def employees(profile: StaffProfile):
    """Temporary staff of the sites this user sees."""
    qs = Employee.objects.filter(type=Employee.Type.TEMP).select_related("site", "position").prefetch_related("terms")
    return qs.filter(site__in=profile.sites.all()) if profile.role == Role.MANAGER else qs


def can_approve(profile: StaffProfile, e: Employee) -> bool:
    """The manager of the employee's site, or an admin (R1-Q2, R2-Q9)."""
    return profile.role == Role.ADMIN or (profile.role == Role.MANAGER and profile.sites.filter(pk=e.site_id).exists())


def row(e: Employee, month: str, today: date) -> dict | None:
    """The month as it stands: adjusted lines, what still blocks it, and whether it is over."""
    first, last = month_range(month)
    terms = [t for t in e.terms.all() if t.start <= last and t.end >= first]
    mine = list(
        TimeEntry.objects.filter(employee=e, work_date__range=(first, last))
        .select_related("employee").prefetch_related("breaks", "offsite_requests")
    )
    if not mine and not terms:
        return None
    all_terms = list(e.terms.all())

    def rate_on(day):
        t = next((t for t in all_terms if t.start <= day <= t.end), all_terms[-1] if all_terms else None)
        return t.rate if t else Decimal(0)

    lines = []
    for x in sorted(mine, key=lambda x: x.clock_in_at):
        if x.status != Status.EDITED or x.clock_out_at is None:
            continue
        minutes, rate = services.worked_minutes(x), rate_on(x.work_date)
        lines.append({
            "date": x.work_date.isoformat(), "in": services.hhmm(x.clock_in_at), "out": services.hhmm(x.clock_out_at),
            "break_minutes": services.break_minutes(x), "minutes": minutes, "rate": str(rate), "wage": str(wage_of(minutes, rate)),
        })
    last_end = max((t.end for t in terms), default=None)
    ends_on = last_end if last_end and last_end < last else last
    to_adjust = sum(1 for x in mine if entries.needs_adjust(x))
    waiting = sum(1 for x in mine if (x.clock_out_at is None and x.status in services.RUNNING) or entries.offsite_waiting(x))
    return {
        "lines": lines,
        "minutes": sum(l["minutes"] for l in lines),
        "wage": sum((Decimal(l["wage"]) for l in lines), Decimal(0)),
        "ends_on": ends_on,
        "status": "notEnded" if ends_on >= today else "toAdjust" if to_adjust else "waiting" if waiting else "ready",
        "to_adjust": to_adjust,
        "waiting": waiting,
    }


def locked_months(qs=None) -> dict[str, list[str]]:
    """Employee code → months with an approval standing: those entries are locked (C2, R15-Q5)."""
    out: dict[str, list[str]] = {}
    for code, month in (qs or PayApproval.objects).filter(revoked_at__isnull=True).values_list("employee__code", "month"):
        out.setdefault(code, []).append(month)
    return out


def is_locked(e: TimeEntry) -> bool:
    return PayApproval.objects.filter(
        employee_id=e.employee_id, month=e.work_date.strftime("%Y-%m"), revoked_at__isnull=True,
    ).exists()


def _day(at):
    return at.astimezone(BANGKOK).date() if at else None


def data(a: PayApproval) -> dict:
    return {
        "code": a.employee.code, "month": a.month, "doc_no": a.doc_no,
        "site_id": a.site.code, "position_id": a.position.code,
        "minutes": a.minutes, "wage": str(a.wage), "ends_on": a.ends_on, "lines": a.lines,
        "at": _day(a.at), "by": a.by.name,
        "revoked": {"at": _day(a.revoked_at), "by": a.revoked_by.name, "reason": a.revoke_reason} if a.revoked_at else None,
    }


def payload(profile: StaffProfile) -> dict:
    qs = PayApproval.objects.select_related("employee", "site", "position", "by__user", "revoked_by__user")
    if profile.role == Role.MANAGER:
        qs = qs.filter(employee__site__in=profile.sites.all())
    return {
        "approvals": [data(a) for a in qs],
        # Every position, switched-off ones too, so old documents keep their names.
        "positions": [{"id": p.code, "name": p.name} for p in Position.objects.all()],
    }


@api_view(["GET"])
@permission_classes([NoHR])
def pay_list(request):
    """`{approvals, positions}`. Hours and drafts come from the employees and time entries APIs."""
    return Response(payload(staff(request)))


@api_view(["GET"])
@permission_classes([IsBackofficeUser])
def summary(request):
    """The menu number: people ready to approve that this user may approve, over the last months."""
    profile = staff(request)
    if profile.role == Role.HR:
        return Response({"waiting": 0})
    today = bangkok_today()
    this = today.strftime("%Y-%m")
    months = [add_month(this, -n) for n in range(BADGE_MONTHS, -1, -1)]
    approved = {(c, m) for c, ms in locked_months().items() for m in ms}
    n = 0
    for e in employees(profile):
        if not can_approve(profile, e):
            continue
        for m in months:
            if (e.code, m) not in approved and (r := row(e, m, today)) and r["status"] == "ready":
                n += 1
    return Response({"waiting": n})


class MonthSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=20)
    month = serializers.RegexField(r"^\d{4}-(0[1-9]|1[0-2])$", error_messages={"invalid": "เดือนต้องเป็น YYYY-MM"})


class ApproveSerializer(MonthSerializer):
    # What the screen showed: if the hours changed since, the user looks again first.
    minutes = serializers.IntegerField(required=False, min_value=0)


class RevokeSerializer(MonthSerializer):
    reason = serializers.CharField(max_length=300, error_messages={"blank": "ใส่เหตุผล", "required": "ใส่เหตุผล"})


WHY = {
    "notEnded": "เดือนหรือช่วงจ้างยังไม่จบ อนุมัติได้หลังจากนั้น",
    "toAdjust": "ยังมีรายการที่ต้องปรับเวลา",
    "waiting": "ยังมีรายการที่รอตัดสินคำขอนอกสถานที่หรือยังทำงานอยู่",
}


def _employee(profile: StaffProfile, code: str) -> Employee | None:
    return employees(profile).filter(code=code).first()


@api_view(["POST"])
@permission_classes([NoHR])
def approve(request):
    """`{code, month, minutes?}`: one person, one month, one document (R15-Q5, R15-Q7).
    409 `not_ready`, `changed`, `status_changed`."""
    body = ApproveSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    v, me = body.validated_data, staff(request)
    e = _employee(me, v["code"])
    if e is None:
        return _bad("not_found", "ไม่พบพนักงานชั่วคราวคนนี้", status.HTTP_404_NOT_FOUND)
    if not can_approve(me, e):
        return _bad("not_allowed", "ผู้บริหารของสาขาที่พนักงานสังกัดหรือแอดมินเป็นคนอนุมัติ", status.HTTP_403_FORBIDDEN)
    try:
        with transaction.atomic():
            Employee.objects.select_for_update().get(pk=e.pk)
            if PayApproval.objects.filter(employee=e, month=v["month"], revoked_at__isnull=True).exists():
                return _bad("status_changed", "อนุมัติไปแล้ว โหลดใหม่เพื่อดูเอกสาร")
            r = row(e, v["month"], bangkok_today())
            if r is None or r["status"] != "ready":
                return _bad("not_ready", WHY.get(r["status"] if r else "", "ไม่มีรายการของเดือนนี้"))
            if "minutes" in v and v["minutes"] != r["minutes"]:
                return _bad("changed", "ชั่วโมงเปลี่ยนไปแล้ว โหลดใหม่แล้วตรวจอีกครั้ง")
            n = PayApproval.objects.filter(month=v["month"]).count() + 1
            PayApproval.objects.create(
                employee=e, month=v["month"], doc_no=f"PAY-{v['month']}-{n:04d}", site=e.site, position=e.position,
                minutes=r["minutes"], wage=r["wage"], ends_on=r["ends_on"], lines=r["lines"], at=timezone.now(), by=me,
            )
    except IntegrityError:
        return _bad("status_changed", "มีคนอนุมัติพร้อมกัน โหลดใหม่แล้วลองอีกครั้ง")
    return Response(payload(me), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([NoHR])
def revoke(request):
    """`{code, month, reason}`: admins only (R15-Q2). The entries can be adjusted again."""
    me = staff(request)
    if me.role != Role.ADMIN:
        return _bad("not_allowed", "แอดมินเท่านั้นที่ยกเลิกการอนุมัติได้", status.HTTP_403_FORBIDDEN)
    body = RevokeSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    v = body.validated_data
    with transaction.atomic():
        a = PayApproval.objects.select_for_update().filter(
            employee__code=v["code"], month=v["month"], revoked_at__isnull=True,
        ).first()
        if a is None:
            return _bad("status_changed", "ไม่มีการอนุมัติที่ยกเลิกได้ อาจถูกยกเลิกไปแล้ว")
        a.revoked_at, a.revoked_by, a.revoke_reason = timezone.now(), me, v["reason"].strip()
        a.save(update_fields=["revoked_at", "revoked_by", "revoke_reason"])
    return Response(payload(me))

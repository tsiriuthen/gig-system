"""Backoffice API for employees (backoffice/employees.md)."""

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from accounts.authentication import staff
from employees import records
from employees.models import DAYS, Employee, Leave, Position, TermRequest
from recruitment.models import Site
from recruitment.services import BANGKOK, bangkok_today


def _day(d):
    return d and d.isoformat()


def _person(user):
    return (user.get_full_name() or user.email) if user else "ระบบ"


def _shift(s):
    return s and {"days": sorted(DAYS.index(d) for d in s.days if d in DAYS), "start": s.start, "end": s.end}


def data(e: Employee, profile, today=None) -> dict:
    today = today or bangkok_today()
    app = e.application
    request = records.pending_request(e)
    declined = records.last_declined(e)
    link = next(iter(e.pin_tokens.all()), None)
    personal = {}
    if app is not None:
        sub = app.subdistrict
        personal = {
            "birth_date": _day(app.birth_date),
            "id_card": app.id_card,
            "race": app.race,
            "nationality": app.nationality,
            "religion": app.religion,
            "address": {
                "line1": app.address_line1, "line2": app.address_line2, "subdistrict": sub.name,
                "district": sub.district.name, "province": sub.district.province.name, "zip": app.zipcode,
            },
            "has_vehicle": app.has_vehicle,
            "vehicle": app.vehicle,
            "applicant_id": str(app.pk),
        }
    return {
        "code": e.code,
        "type": e.type,
        "first_name": e.first_name,
        "last_name": e.last_name,
        "nickname": e.nickname,
        "phone": e.phone,
        "email": e.email,
        **personal,
        "site_id": e.site.code,
        "position_id": e.position.code,
        # The newest shift, even one that starts tomorrow: that is what HR last set.
        "shift": _shift(records.latest_shift(e)),
        "terms": [
            {"site_id": t.site.code, "position_id": t.position.code, "start": _day(t.start), "end": _day(t.end),
             "rate": float(t.rate), "approved_by": _person(t.approved_by), "approved_at": _day(t.approved_at)}
            for t in e.terms.all()
        ],
        "request": request and {
            "kind": request.kind, "site_id": request.site.code, "position_id": request.position.code,
            "start": _day(request.start), "end": _day(request.end), "note": request.note,
            "by": _person(request.by), "at": _day(request.at),
        },
        "declined": declined and {
            "kind": declined.kind, "reason": declined.reason, "by": _person(declined.decided_by), "at": _day(declined.decided_at),
        },
        "hold": e.hold and {"kind": e.hold, "reason": e.hold_reason, "by": _person(e.hold_by), "at": _day(e.hold_at)},
        "start_date": _day(e.start_date),
        "leaves": [
            {"id": str(lv.pk), "type": lv.type, "start": _day(lv.start), "end": _day(lv.end), "note": lv.note,
             "by": _person(lv.by), "at": _day(lv.at)}
            for lv in e.leaves.all()
        ],
        "pin_set": bool(e.pin_hash),
        "pin_sent_at": link and _day(timezone.localtime(link.created_at, BANGKOK).date()),
        "history": [
            {"at": _day(timezone.localtime(ev.at, BANGKOK).date()), "by": _person(ev.by), "text": ev.text}
            for ev in e.events.all()
        ],
        "status": records.status_of(e, today),
        "actions": records.actions(profile, e, today),
    }


def _get(request, code) -> Employee:
    return get_object_or_404(records.with_related(records.visible(staff(request))), code=code)


def _respond(request, e, **extra):
    return Response({"employee": data(e, staff(request)), **extra})


class ShiftSerializer(serializers.Serializer):
    days = serializers.ListField(child=serializers.IntegerField(min_value=0, max_value=6), allow_empty=True)
    start = serializers.RegexField(r"^([01]\d|2[0-3]):[0-5]\d$")
    end = serializers.RegexField(r"^(([01]\d|2[0-3]):[0-5]\d|24:00)$")

    def to_shift(self):
        v = self.validated_data
        return records.ShiftData([DAYS[i] for i in sorted(set(v["days"]))], v["start"], v["end"])


class NewEmployeeSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    nickname = serializers.CharField(max_length=50, allow_blank=True, default="")
    phone = serializers.RegexField(r"^0\d{9}$", error_messages={"invalid": "เบอร์โทรต้องเป็นตัวเลข 10 หลัก"})
    email = serializers.EmailField()
    site = serializers.SlugRelatedField(slug_field="code", queryset=Site.objects.all())
    position = serializers.SlugRelatedField(slug_field="code", queryset=Position.objects.all())
    shift = ShiftSerializer()


@api_view(["GET", "POST"])
def employees(request):
    """GET: everyone this user may see (HR and admins: all; a manager: their sites' staff and
    people with a request to join them). POST: a new permanent employee, with the set-PIN email."""
    profile = staff(request)
    if request.method == "GET":
        today = bangkok_today()
        qs = records.with_related(records.visible(profile))
        return Response({"employees": [data(e, profile, today) for e in qs], "today": _day(today)})
    body = NewEmployeeSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    v = body.validated_data
    s = v["shift"]
    shift = records.ShiftData([DAYS[i] for i in sorted(set(s["days"]))], s["start"], s["end"])
    e, sent = records.create_permanent(
        profile, first_name=v["first_name"].strip(), last_name=v["last_name"].strip(), nickname=v["nickname"].strip(),
        phone=v["phone"], email=v["email"], site=v["site"], position=v["position"], shift=shift,
    )
    return Response({"employee": data(e, profile), "pin_email_sent": sent}, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def employee(request, code):
    """One employee with `actions`: what this user can do now. 404 when not theirs to see."""
    return _respond(request, _get(request, code))


@api_view(["GET"])
def summary(request):
    """The number on the "พนักงาน" menu: requests waiting for this user to decide."""
    profile = staff(request)
    if profile.role == records.Role.HR:
        return Response({"waiting": 0})
    qs = TermRequest.objects.filter(status=TermRequest.Status.PENDING)
    if profile.role == records.Role.MANAGER:
        qs = qs.filter(site__in=profile.sites.all())
    return Response({"waiting": qs.count()})


class RequestSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=TermRequest.Kind.choices)
    site = serializers.SlugRelatedField(slug_field="code", queryset=Site.objects.all(), required=False)
    position = serializers.SlugRelatedField(slug_field="code", queryset=Position.objects.all(), required=False)
    start = serializers.DateField(required=False)
    end = serializers.DateField()
    note = serializers.CharField(max_length=500, allow_blank=True, default="")

    def validate(self, v):
        if v["kind"] == TermRequest.Kind.REHIRE:
            missing = {f: ["ต้องระบุ"] for f in ("site", "position", "start") if f not in v}
            if missing:
                raise serializers.ValidationError(missing)
        return v


class ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500, error_messages={"blank": "ใส่เหตุผล", "required": "ใส่เหตุผล"})


class LeaveSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=Leave.Type.choices)
    start = serializers.DateField()
    end = serializers.DateField()
    note = serializers.CharField(max_length=500, allow_blank=True, default="")


def _body(serializer_class, request):
    s = serializer_class(data=request.data)
    s.is_valid(raise_exception=True)
    return s.validated_data


@api_view(["POST"])
def action(request, code, name):
    """Does `name` to the employee and answers with the employee as it is now.

    `shift` `{days, start, end}` (from tomorrow) · `request` `{kind, end, site?, position?, start?, note}` ·
    `cancel-request` · `approve` · `decline` `{reason}` · `suspend` `{reason}` · `resume` ·
    `terminate` `{reason}` · `resend-pin` · `leave` `{type, start, end, note}` · `cancel-leave` `{id}`.
    409 `status_changed` when it no longer applies, 403 `forbidden` when not this user's to do.
    """
    profile = staff(request)
    pk = _get(request, code).pk
    extra = {}
    if name == "shift":
        s = ShiftSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        e = records.edit_shift(profile, pk, s.to_shift())
    elif name == "request":
        v = _body(RequestSerializer, request)
        e = records.request_term(profile, pk, v["kind"], site=v.get("site"), position=v.get("position"),
                                 start=v.get("start"), end=v["end"], note=v["note"])
    elif name == "cancel-request":
        e = records.cancel_request(profile, pk)
    elif name == "approve":
        e = records.approve_request(profile, pk)
    elif name == "decline":
        e = records.decline_request(profile, pk, _body(ReasonSerializer, request)["reason"])
    elif name == "suspend":
        e = records.hold(profile, pk, Employee.Hold.SUSPENDED, _body(ReasonSerializer, request)["reason"])
    elif name == "terminate":
        e = records.hold(profile, pk, Employee.Hold.TERMINATED, _body(ReasonSerializer, request)["reason"])
    elif name == "resume":
        e = records.resume(profile, pk)
    elif name == "resend-pin":
        e, extra["pin_email_sent"] = records.resend_pin(profile, pk)
    elif name == "leave":
        v = _body(LeaveSerializer, request)
        e = records.add_leave(profile, pk, type=v["type"], start=v["start"], end=v["end"], note=v["note"])
    elif name == "cancel-leave":
        e = records.cancel_leave(profile, pk, request.data.get("id"))
    else:
        return Response({"detail": "ไม่มีคำสั่งนี้"}, status=status.HTTP_404_NOT_FOUND)
    return _respond(request, e, **extra)

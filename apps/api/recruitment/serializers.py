from rest_framework import serializers

from recruitment.models import Application, Day, Site, Subdistrict, TimeSlot
from recruitment.services import bangkok_today, submit_application
from recruitment.validators import MIN_AGE, PHONE_PATTERN, ZIPCODE_PATTERN, age_on, is_thai_id

# Error messages match the recruit register form (apps/recruit/src/features/register/validation.ts).
REQUIRED = {
    "first_name": "กรอกชื่อ",
    "last_name": "กรอกนามสกุล",
    "phone": "เบอร์โทรต้องเป็นตัวเลข 10 หลัก ขึ้นต้นด้วย 0",
    "email": "กรอกอีเมล",
    "birth_date": "เลือกวันเกิด",
    "id_card": "เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก",
    "race": "กรอกเชื้อชาติ",
    "nationality": "กรอกสัญชาติ",
    "religion": "กรอกศาสนา",
    "address_line1": "กรอกบ้านเลขที่และถนน",
    "province_id": "เลือกจังหวัด",
    "district_id": "เลือกอำเภอ/เขต",
    "subdistrict_id": "เลือกตำบล/แขวง",
    "zipcode": "รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก",
    "site_ids": "เลือกอย่างน้อย 1 สถานที่",
    "days": "เลือกอย่างน้อย 1 วัน",
    "time_slots": "เลือกอย่างน้อย 1 ช่วงเวลา",
    "consent": "ต้องยินยอมก่อนส่งใบสมัคร",
}


def required(field):
    message = REQUIRED[field]
    return {"required": message, "blank": message, "null": message, "empty": message, "invalid": message}


class SiteSerializer(serializers.ModelSerializer):
    id = serializers.CharField(source="code")

    class Meta:
        model = Site
        fields = ["id", "name", "area"]


class ApplicationSerializer(serializers.Serializer):
    """What the register form sends. Field names follow the form, in snake_case."""

    first_name = serializers.CharField(max_length=100, error_messages=required("first_name"))
    last_name = serializers.CharField(max_length=100, error_messages=required("last_name"))
    nickname = serializers.CharField(max_length=50, required=False, allow_blank=True, default="")
    phone = serializers.CharField(error_messages=required("phone"))
    email = serializers.EmailField(
        max_length=254,
        error_messages={**required("email"), "invalid": "รูปแบบอีเมลไม่ถูกต้อง เช่น somchai@gmail.com"},
    )
    birth_date = serializers.DateField(error_messages={**required("birth_date"), "invalid": "วันเกิดไม่ถูกต้อง"})
    id_card = serializers.CharField(error_messages=required("id_card"))
    race = serializers.CharField(max_length=50, error_messages=required("race"))
    nationality = serializers.CharField(max_length=50, error_messages=required("nationality"))
    religion = serializers.CharField(max_length=50, error_messages=required("religion"))

    address_line1 = serializers.CharField(
        max_length=120, error_messages={**required("address_line1"), "max_length": "ไม่เกิน 120 ตัวอักษร"}
    )
    address_line2 = serializers.CharField(
        max_length=120, required=False, allow_blank=True, default="", error_messages={"max_length": "ไม่เกิน 120 ตัวอักษร"}
    )
    province_id = serializers.CharField(error_messages=required("province_id"))
    district_id = serializers.CharField(error_messages=required("district_id"))
    subdistrict_id = serializers.CharField(error_messages=required("subdistrict_id"))
    zipcode = serializers.CharField(error_messages=required("zipcode"))

    has_vehicle = serializers.BooleanField(required=False, allow_null=True, default=None)
    vehicle = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")

    site_ids = serializers.ListField(child=serializers.CharField(), error_messages=required("site_ids"))
    days = serializers.ListField(
        child=serializers.ChoiceField(choices=Day.choices, error_messages={"invalid_choice": "วันไม่ถูกต้อง"}),
        error_messages=required("days"),
    )
    time_slots = serializers.ListField(
        child=serializers.ChoiceField(choices=TimeSlot.choices, error_messages={"invalid_choice": "ช่วงเวลาไม่ถูกต้อง"}),
        error_messages=required("time_slots"),
    )
    experience = serializers.CharField(
        max_length=500, required=False, allow_blank=True, default="", error_messages={"max_length": "ไม่เกิน 500 ตัวอักษร"}
    )
    consent = serializers.BooleanField(error_messages=required("consent"))

    def validate_phone(self, value):
        if not PHONE_PATTERN.match(value):
            raise serializers.ValidationError(REQUIRED["phone"])
        return value

    def validate_id_card(self, value):
        if len(value) != 13 or not value.isdigit():
            raise serializers.ValidationError(REQUIRED["id_card"])
        if not is_thai_id(value):
            raise serializers.ValidationError("เลขบัตรประชาชนไม่ถูกต้อง ตรวจสอบอีกครั้ง")
        return value

    def validate_birth_date(self, value):
        if age_on(value, bangkok_today()) < MIN_AGE:
            raise serializers.ValidationError(f"ต้องมีอายุ {MIN_AGE} ปีขึ้นไป")
        return value

    def validate_zipcode(self, value):
        if not ZIPCODE_PATTERN.match(value):
            raise serializers.ValidationError(REQUIRED["zipcode"])
        return value

    def validate_site_ids(self, value):
        codes = list(dict.fromkeys(value))
        if not codes:
            raise serializers.ValidationError(REQUIRED["site_ids"])
        sites = list(Site.objects.filter(code__in=codes, is_hiring=True, closed_at__isnull=True))
        if len(sites) != len(codes):
            raise serializers.ValidationError("มีสถานที่ที่ไม่เปิดรับสมัครแล้ว เลือกใหม่อีกครั้ง")
        return sites

    def validate_days(self, value):
        if not value:
            raise serializers.ValidationError(REQUIRED["days"])
        return list(dict.fromkeys(value))

    def validate_time_slots(self, value):
        if not value:
            raise serializers.ValidationError(REQUIRED["time_slots"])
        return list(dict.fromkeys(value))

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError(REQUIRED["consent"])
        return value

    def validate(self, attrs):
        errors = {}
        subdistrict = (
            Subdistrict.objects.select_related("district__province").filter(code=attrs["subdistrict_id"]).first()
        )
        if subdistrict is None or subdistrict.district.code != attrs["district_id"]:
            errors["subdistrict_id"] = REQUIRED["subdistrict_id"]
        if subdistrict is not None and subdistrict.district.province.code != attrs["province_id"]:
            errors["district_id"] = REQUIRED["district_id"]
        if attrs["has_vehicle"] and not attrs["vehicle"].strip():
            errors["vehicle"] = "ระบุยานพาหนะ เช่น รถจักรยานยนต์"
        if errors:
            raise serializers.ValidationError(errors)
        attrs["subdistrict"] = subdistrict
        if not attrs["has_vehicle"]:
            attrs["vehicle"] = ""
        return attrs

    def create(self, validated_data):
        return submit_application(validated_data)


class ApplicationCreatedSerializer(serializers.ModelSerializer):
    class Meta:
        model = Application
        fields = ["application_no"]


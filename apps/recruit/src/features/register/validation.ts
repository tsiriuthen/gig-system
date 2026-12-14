import { BANGKOK_ID } from "./thai-address";

export const DAYS = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."] as const;
export const TIME_SLOTS = [
  { id: "morning", label: "เช้า", hint: "06:00–12:00" },
  { id: "afternoon", label: "บ่าย", hint: "12:00–17:00" },
  { id: "evening", label: "เย็น", hint: "17:00–22:00" },
  { id: "night", label: "กลางคืน", hint: "22:00–06:00" },
] as const;

export type Day = (typeof DAYS)[number];
export type TimeSlot = (typeof TIME_SLOTS)[number]["id"];
export type Step = 1 | 2 | 3;

export interface RegisterValues {
  firstName: string;
  lastName: string;
  nickname: string;
  phone: string;
  /** Required: the PIN set-up link is sent here once the application is approved. */
  email: string;
  birthDate: string;
  /** 13 digits, no dashes. */
  idCard: string;
  /** เชื้อชาติ */
  race: string;
  /** สัญชาติ */
  nationality: string;
  /** Sensitive personal data under PDPA: collecting it needs explicit consent (open question in register.md). */
  religion: string;
  /** House no., village no., building, soi, road. */
  addressLine1: string;
  /** Village/estate name, floor, room. Optional. */
  addressLine2: string;
  provinceId: string;
  /** อำเภอ, or เขต in Bangkok. */
  districtId: string;
  /** ตำบล, or แขวง in Bangkok. */
  subdistrictId: string;
  /** Filled from the subdistrict; editable because a few subdistricts span two postcodes. */
  zipcode: string;
  hasVehicle: "" | "yes" | "no";
  /** What the vehicle is, e.g. รถจักรยานยนต์; only when hasVehicle is "yes". */
  vehicle: string;
  siteIds: string[];
  days: Day[];
  timeSlots: TimeSlot[];
  experience: string;
  consent: boolean;
}

export const emptyValues: RegisterValues = {
  firstName: "",
  lastName: "",
  nickname: "",
  phone: "",
  email: "",
  birthDate: "",
  idCard: "",
  race: "",
  nationality: "",
  religion: "",
  addressLine1: "",
  addressLine2: "",
  provinceId: "",
  districtId: "",
  subdistrictId: "",
  zipcode: "",
  hasVehicle: "",
  vehicle: "",
  siteIds: [],
  days: [],
  timeSlots: [],
  experience: "",
  consent: false,
};

export const MIN_AGE = 18;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const ADDRESS_LINE_MAX = 120;
export const EXPERIENCE_MAX = 500;

export type Errors = Partial<Record<keyof RegisterValues, string>>;

/** Thai national ID: 13 digits whose last digit is the checksum of the first 12. */
export function isThaiId(id: string) {
  if (!/^\d{13}$/.test(id)) return false;
  const sum = [...id.slice(0, 12)].reduce((s, d, i) => s + Number(d) * (13 - i), 0);
  return (11 - (sum % 11)) % 10 === Number(id[12]);
}

function ageOn(birthDate: string, today: Date) {
  const b = new Date(`${birthDate}T00:00:00`);
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age -= 1;
  return age;
}

/**
 * Errors for the fields on one step only. `today` is a function so the clock is
 * read only when a birth date actually needs checking.
 */
export function validateStep(step: Step, v: RegisterValues, today: () => Date): Errors {
  const e: Errors = {};
  if (step === 1) {
    if (!v.firstName.trim()) e.firstName = "กรอกชื่อ";
    if (!v.lastName.trim()) e.lastName = "กรอกนามสกุล";
    if (v.phone.length !== 10 || !v.phone.startsWith("0")) e.phone = "เบอร์โทรต้องเป็นตัวเลข 10 หลัก ขึ้นต้นด้วย 0";
    if (!v.email.trim()) e.email = "กรอกอีเมล";
    else if (!EMAIL_PATTERN.test(v.email.trim())) e.email = "รูปแบบอีเมลไม่ถูกต้อง เช่น somchai@gmail.com";
    if (!v.birthDate) e.birthDate = "เลือกวันเกิด";
    else if (ageOn(v.birthDate, today()) < MIN_AGE) e.birthDate = `ต้องมีอายุ ${MIN_AGE} ปีขึ้นไป`;
    if (v.idCard.length !== 13) e.idCard = "เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก";
    else if (!isThaiId(v.idCard)) e.idCard = "เลขบัตรประชาชนไม่ถูกต้อง ตรวจสอบอีกครั้ง";
    if (!v.race.trim()) e.race = "กรอกเชื้อชาติ";
    if (!v.nationality.trim()) e.nationality = "กรอกสัญชาติ";
    if (!v.religion.trim()) e.religion = "กรอกศาสนา";
    const bkk = v.provinceId === BANGKOK_ID;
    if (!v.addressLine1.trim()) e.addressLine1 = "กรอกบ้านเลขที่และถนน";
    if (!v.provinceId) e.provinceId = "เลือกจังหวัด";
    const [districtWord, subdistrictWord] = !v.provinceId ? ["อำเภอ/เขต", "ตำบล/แขวง"] : bkk ? ["เขต", "แขวง"] : ["อำเภอ", "ตำบล"];
    if (!v.districtId) e.districtId = `เลือก${districtWord}`;
    if (!v.subdistrictId) e.subdistrictId = `เลือก${subdistrictWord}`;
    if (!/^\d{5}$/.test(v.zipcode)) e.zipcode = "รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก";
    if (v.hasVehicle === "yes" && !v.vehicle.trim()) e.vehicle = "ระบุยานพาหนะ เช่น รถจักรยานยนต์";
  }
  if (step === 2) {
    if (v.siteIds.length === 0) e.siteIds = "เลือกอย่างน้อย 1 สถานที่";
    if (v.days.length === 0) e.days = "เลือกอย่างน้อย 1 วัน";
    if (v.timeSlots.length === 0) e.timeSlots = "เลือกอย่างน้อย 1 ช่วงเวลา";
    if (v.experience.length > EXPERIENCE_MAX) e.experience = `ไม่เกิน ${EXPERIENCE_MAX} ตัวอักษร`;
  }
  if (step === 3) {
    if (!v.consent) e.consent = "ต้องยินยอมก่อนส่งใบสมัคร";
  }
  return e;
}

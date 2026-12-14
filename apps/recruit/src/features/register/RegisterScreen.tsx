"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { Combobox, DateField, MultiSelect, PhoneInput, thaiLongDate, toIso } from "@gig/ui";
import { Chip, Field } from "./Field";
import {
  ADDRESS_LINE_MAX,
  DAYS,
  EXPERIENCE_MAX,
  MIN_AGE,
  TIME_SLOTS,
  emptyValues,
  validateStep,
  type Errors,
  type RegisterValues,
  type Step,
} from "./validation";
import { divisionLabels, formatAddress, lookup, sortProvinces, type Province } from "./thai-address";

export interface Site {
  id: string;
  name: string;
  area: string;
}

export type RegisterResult =
  | { kind: "success"; applicationNo: string }
  /** This phone already has an application waiting for review. */
  | { kind: "duplicate_pending" }
  /** This phone already belongs to an employee. */
  | { kind: "already_employee" }
  /** The API turned the form down, e.g. a chosen site stopped hiring. One message per problem. */
  | { kind: "invalid"; messages: string[] }
  /** Too many sends from this connection in the last hour. */
  | { kind: "rate_limited" }
  | { kind: "network" };

export interface RegisterScreenProps {
  /** Sites currently hiring, offered in the site dropdown. */
  sites: Site[];
  /** Provinces → districts → subdistricts for the address dropdowns. */
  addressData: Province[];
  initialStep?: Step;
  defaultValues?: Partial<RegisterValues>;
  /** Show the current step's validation errors straight away (for stories and tests). */
  showErrors?: boolean;
  /** Open the site dropdown on load (for stories). */
  siteDropdownOpen?: boolean;
  /** Pre-fill the site search box (for stories). */
  siteSearchQuery?: string;
  /** Open one address box with this search text (for stories). */
  addressSearch?: { field: "provinceId" | "districtId" | "subdistrictId"; query: string };
  submitting?: boolean;
  result?: RegisterResult | null;
  /** Date used for the age check, as YYYY-MM-DD. Defaults to today. */
  today?: string;
  /** Link to the timeclock sign-in, shown when the phone already belongs to an employee. */
  timeclockLoginUrl?: string;
  onSubmit?: (values: RegisterValues) => void;
}

const STEPS = [
  { short: "ข้อมูลส่วนตัว", title: "ข้อมูลส่วนตัวและการติดต่อ" },
  { short: "ความพร้อม", title: "ความพร้อมทำงาน" },
  { short: "ยืนยัน", title: "ตรวจสอบและยืนยัน" },
] as const;

/** Placeholders show a sample answer, so people see the expected format. */
function example(value: string | undefined) {
  return value ? `ตัวอย่าง ${value}` : "";
}

/** "1101700203450" → "1-1017-00203-45-0", the way it is printed on the card. */
function formatIdCard(id: string) {
  return id.length === 13 ? `${id[0]}-${id.slice(1, 5)}-${id.slice(5, 10)}-${id.slice(10, 12)}-${id[12]}` : id || "-";
}

/** For useSyncExternalStore: today does not need to update while the form is open. */
const noSubscribe = () => () => {};

function toggle<T>(list: T[], item: T, on: boolean) {
  return on ? [...list, item] : list.filter((x) => x !== item);
}


/**
 * Job application form. Layout follows the width of its container (CSS container
 * queries), so the same component works in a phone frame and on a desktop page.
 */
export function RegisterScreen(props: RegisterScreenProps) {
  return (
    <div className="@container min-h-full bg-base-200 text-base-content">
      <RegisterBody {...props} />
    </div>
  );
}

function RegisterBody({
  sites,
  addressData,
  initialStep = 1,
  defaultValues,
  showErrors = false,
  siteDropdownOpen = false,
  siteSearchQuery,
  addressSearch,
  submitting = false,
  result = null,
  today,
  timeclockLoginUrl = "/login",
  onSubmit,
}: RegisterScreenProps) {
  const [step, setStep] = useState<Step>(initialStep);
  const [values, setValues] = useState<RegisterValues>({ ...emptyValues, ...defaultValues });
  const [touched, setTouched] = useState<Partial<Record<Step, boolean>>>(showErrors ? { [initialStep]: true } : {});

  const getToday = () => (today ? new Date(`${today}T00:00:00`) : new Date());
  // Birthday calendar: back 80 years, up to today, opening on the year someone turns MIN_AGE.
  // The clock is read only in the browser (undefined while rendering on the server).
  const clientToday = useSyncExternalStore(noSubscribe, () => toIso(new Date()), () => undefined);
  const birthRange = useMemo(() => {
    const iso = today ?? clientToday;
    if (!iso) return undefined;
    const t = new Date(`${iso}T00:00:00`);
    const yearsAgo = (n: number) => toIso(new Date(t.getFullYear() - n, t.getMonth(), t.getDate()));
    return { min: yearsAgo(80), max: iso, open: yearsAgo(MIN_AGE) };
  }, [today, clientToday]);
  const stepErrors = validateStep(step, values, getToday);
  const errors: Errors = touched[step] ? stepErrors : {};
  const set = <K extends keyof RegisterValues>(key: K, value: RegisterValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  if (result?.kind === "success") {
    return <SuccessView applicationNo={result.applicationNo} name={values.firstName} />;
  }

  const next = (event: FormEvent) => {
    event.preventDefault();
    if (Object.keys(stepErrors).length > 0) {
      setTouched((t) => ({ ...t, [step]: true }));
      return;
    }
    if (step < 3) setStep((step + 1) as Step);
    else onSubmit?.(values);
  };

  const { province, district } = lookup(addressData, values.provinceId, values.districtId, values.subdistrictId);
  const labels = divisionLabels(values.provinceId);
  // Picking a higher level clears the levels below it; picking a subdistrict fills the postcode.
  const pickProvince = (provinceId: string) => setValues((v) => ({ ...v, provinceId, districtId: "", subdistrictId: "", zipcode: "" }));
  const pickDistrict = (districtId: string) => setValues((v) => ({ ...v, districtId, subdistrictId: "", zipcode: "" }));
  const pickSubdistrict = (subdistrictId: string) =>
    setValues((v) => ({ ...v, subdistrictId, zipcode: district?.subdistricts.find((x) => x.id === subdistrictId)?.zipcode ?? "" }));
  const provinceOptions = sortProvinces(addressData).map((p) => ({ value: p.id, label: p.name }));
  const districtOptions = (province?.districts ?? []).map((d) => ({ value: d.id, label: d.name }));
  const subdistrictOptions = (district?.subdistricts ?? []).map((x) => ({ value: x.id, label: x.name, description: x.zipcode }));
  const districtWord = values.provinceId ? labels.district : "อำเภอ/เขต";
  const subdistrictWord = values.provinceId ? labels.subdistrict : "ตำบล/แขวง";

  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  const inputClass = (field: keyof RegisterValues) => `input h-13 w-full ${errors[field] ? "input-error" : ""}`;
  const describe = (field: keyof RegisterValues, hint = false) =>
    errors[field] ? `${field}-error` : hint ? `${field}-hint` : undefined;

  return (
    <Card>
      <header className="flex flex-col gap-4 bg-base-100 px-5 pb-4 pt-6 @3xl:gap-6 @3xl:border-b @3xl:border-base-300 @3xl:px-10 @3xl:py-8">
        <h1 className="text-[22px] font-bold leading-tight @3xl:text-3xl">สมัครพนักงานชั่วคราว</h1>
        <ul className="steps w-full text-xs @3xl:text-sm" aria-label={`ขั้นที่ ${step} จาก ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <li key={s.short} className={`step ${i < step ? "step-primary" : ""}`} aria-current={i + 1 === step ? "step" : undefined}>
              {s.short}
            </li>
          ))}
        </ul>
      </header>

      <form className="flex flex-1 flex-col" onSubmit={next} noValidate>
        <div className="flex flex-1 flex-col gap-5 px-5 py-5 @3xl:px-10 @3xl:py-8">
          <h2 className="text-lg font-semibold @3xl:text-xl">
            {step}. {STEPS[step - 1].title}
          </h2>

          {step === 1 && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-5 @3xl:gap-x-6">
              <Field id="firstName" label="ชื่อ" required error={errors.firstName}>
                <input id="firstName" autoComplete="given-name" placeholder={example("สมชาย")} className={inputClass("firstName")} value={values.firstName} onChange={(e) => set("firstName", e.target.value)} aria-invalid={!!errors.firstName || undefined} aria-describedby={describe("firstName")} />
              </Field>
              <Field id="lastName" label="นามสกุล" required error={errors.lastName}>
                <input id="lastName" autoComplete="family-name" placeholder={example("ใจดี")} className={inputClass("lastName")} value={values.lastName} onChange={(e) => set("lastName", e.target.value)} aria-invalid={!!errors.lastName || undefined} aria-describedby={describe("lastName")} />
              </Field>
              <div className="col-span-2 @3xl:col-span-1">
                <Field id="nickname" label="ชื่อเล่น">
                  <input id="nickname" placeholder={example("ชาย")} className="input h-13 w-full" value={values.nickname} onChange={(e) => set("nickname", e.target.value)} />
                </Field>
              </div>
              <div className="col-span-2 @3xl:col-span-1">
                <Field id="birthDate" label="วันเกิด" required error={errors.birthDate}>
                  <DateField
                    id="birthDate"
                    size="lg"
                    yearPicker
                    format={thaiLongDate}
                    placeholder="เลือกวันเกิด"
                    min={birthRange?.min}
                    max={birthRange?.max}
                    defaultMonth={birthRange?.open}
                    value={values.birthDate}
                    onChange={(iso) => set("birthDate", iso)}
                    invalid={!!errors.birthDate}
                    describedBy={describe("birthDate")}
                  />
                </Field>
              </div>
              <div className="col-span-2 @3xl:col-span-1">
                <Field id="idCard" label="เลขบัตรประชาชน" required error={errors.idCard}>
                  <input id="idCard" inputMode="numeric" autoComplete="off" placeholder={example("1101700203450")} className={`${inputClass("idCard")} tabular-nums tracking-wide`} value={values.idCard} onChange={(e) => set("idCard", e.target.value.replace(/\D/g, "").slice(0, 13))} aria-invalid={!!errors.idCard || undefined} aria-describedby={describe("idCard")} />
                </Field>
              </div>
              <div className="col-span-2 grid grid-cols-2 gap-x-3 gap-y-5 @3xl:col-span-1 @3xl:grid-cols-3">
                <Field id="race" label="เชื้อชาติ" required error={errors.race}>
                  <input id="race" placeholder={example("ไทย")} className={inputClass("race")} value={values.race} onChange={(e) => set("race", e.target.value)} aria-invalid={!!errors.race || undefined} aria-describedby={describe("race")} />
                </Field>
                <Field id="nationality" label="สัญชาติ" required error={errors.nationality}>
                  <input id="nationality" placeholder={example("ไทย")} className={inputClass("nationality")} value={values.nationality} onChange={(e) => set("nationality", e.target.value)} aria-invalid={!!errors.nationality || undefined} aria-describedby={describe("nationality")} />
                </Field>
                <div className="col-span-2 @3xl:col-span-1">
                  <Field id="religion" label="ศาสนา" required error={errors.religion}>
                    <input id="religion" placeholder={example("พุทธ")} className={inputClass("religion")} value={values.religion} onChange={(e) => set("religion", e.target.value)} aria-invalid={!!errors.religion || undefined} aria-describedby={describe("religion")} />
                  </Field>
                </div>
              </div>
              <div className="col-span-2 @3xl:col-span-1">
                <Field id="phone" label="เบอร์โทร" required error={errors.phone}>
                  <PhoneInput id="phone" placeholder={example("0812345678")} value={values.phone} onChange={(v) => set("phone", v)} invalid={!!errors.phone} describedBy={describe("phone")} />
                </Field>
              </div>
              <div className="col-span-2 @3xl:col-span-1">
                <Field id="email" label="อีเมล" required error={errors.email}>
                  <input id="email" type="email" inputMode="email" autoComplete="email" placeholder={example("somchai@gmail.com")} className={inputClass("email")} value={values.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email || undefined} aria-describedby={describe("email")} />
                </Field>
              </div>
              <fieldset className="col-span-2 flex flex-col gap-4 rounded-box border border-base-300 p-4 @3xl:p-5">
                <legend className="px-1 text-sm font-semibold">
                  ที่อยู่ปัจจุบัน<span className="text-red-700"> *</span>
                </legend>
                <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2 @3xl:gap-x-6">
                  <div className="@3xl:col-span-2">
                    <Field id="addressLine1" label="ที่อยู่" required error={errors.addressLine1}>
                      <input id="addressLine1" autoComplete="address-line1" maxLength={ADDRESS_LINE_MAX} placeholder={example("99/1 หมู่ 3 ซอยพหลโยธิน 5 ถนนพหลโยธิน")} className={inputClass("addressLine1")} value={values.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} aria-invalid={!!errors.addressLine1 || undefined} aria-describedby={describe("addressLine1")} />
                    </Field>
                  </div>
                  <div className="@3xl:col-span-2">
                    <Field id="addressLine2" label="ที่อยู่ บรรทัดที่ 2">
                      <input id="addressLine2" autoComplete="address-line2" maxLength={ADDRESS_LINE_MAX} placeholder={example("หมู่บ้านสุขใจ อาคาร A ชั้น 3 ห้อง 305")} className="input h-13 w-full" value={values.addressLine2} onChange={(e) => set("addressLine2", e.target.value)} />
                    </Field>
                  </div>
                  <Field id="provinceId" label="จังหวัด" required error={errors.provinceId}>
                    <Combobox id="provinceId" options={provinceOptions} value={values.provinceId} onChange={pickProvince} placeholder="เลือกจังหวัด" emptyText="ไม่พบจังหวัดที่ค้นหา" invalid={!!errors.provinceId} describedBy={describe("provinceId")} defaultQuery={addressSearch?.field === "provinceId" ? addressSearch.query : undefined} />
                  </Field>
                  <Field id="districtId" label={districtWord} required error={errors.districtId}>
                    <Combobox id="districtId" options={districtOptions} value={values.districtId} onChange={pickDistrict} disabled={!province} placeholder={`เลือก${districtWord}`} emptyText={`ไม่พบ${districtWord}ที่ค้นหา`} invalid={!!errors.districtId} describedBy={describe("districtId")} defaultQuery={addressSearch?.field === "districtId" ? addressSearch.query : undefined} />
                  </Field>
                  <Field id="subdistrictId" label={subdistrictWord} required error={errors.subdistrictId}>
                    <Combobox id="subdistrictId" options={subdistrictOptions} value={values.subdistrictId} onChange={pickSubdistrict} disabled={!district} placeholder={`เลือก${subdistrictWord}`} emptyText={`ไม่พบ${subdistrictWord}ที่ค้นหา`} invalid={!!errors.subdistrictId} describedBy={describe("subdistrictId")} defaultQuery={addressSearch?.field === "subdistrictId" ? addressSearch.query : undefined} />
                  </Field>
                  <Field id="zipcode" label="รหัสไปรษณีย์" required error={errors.zipcode}>
                    <input id="zipcode" type="text" inputMode="numeric" autoComplete="postal-code" maxLength={5} placeholder={example(subdistrictOptions[0]?.description ?? "10400")} className={inputClass("zipcode")} value={values.zipcode} onChange={(e) => set("zipcode", e.target.value.replace(/\D/g, "").slice(0, 5))} aria-invalid={!!errors.zipcode || undefined} aria-describedby={describe("zipcode")} />
                  </Field>
                </div>
              </fieldset>
              <div className="col-span-2 @3xl:col-span-1">
                <Field id="hasVehicle" label="มีพาหนะส่วนตัวไหม" group>
                  <div className="grid grid-cols-2 gap-2">
                    {(["yes", "no"] as const).map((opt) => (
                      <label key={opt} className="flex min-h-13 cursor-pointer items-center justify-center rounded-field border border-base-300 bg-base-100 font-medium has-checked:border-primary has-checked:bg-primary has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
                        <input type="radio" name="hasVehicle" className="sr-only" checked={values.hasVehicle === opt} onChange={() => { set("hasVehicle", opt); if (opt === "no") set("vehicle", ""); }} />
                        {opt === "yes" ? "มี" : "ไม่มี"}
                      </label>
                    ))}
                  </div>
                </Field>
              </div>
              {values.hasVehicle === "yes" && (
                <div className="col-span-2 @3xl:col-span-1">
                  <Field id="vehicle" label="ระบุยานพาหนะ" required error={errors.vehicle}>
                    <input id="vehicle" placeholder={example("รถจักรยานยนต์")} className={inputClass("vehicle")} value={values.vehicle} onChange={(e) => set("vehicle", e.target.value)} aria-invalid={!!errors.vehicle || undefined} aria-describedby={describe("vehicle")} />
                  </Field>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-5 @3xl:gap-6">
              <Field id="siteIds" label="สถานที่ที่สะดวกไปทำงาน" required group error={errors.siteIds} hint="พิมพ์ค้นหาชื่อสถานที่หรือจังหวัด เลือกได้หลายแห่ง">
                <MultiSelect
                  id="siteIds"
                  label="สถานที่ที่สะดวกไปทำงาน"
                  placeholder="เลือกสถานที่"
                  emptyText="ไม่พบสถานที่ที่ค้นหา"
                  options={sites.map((s) => ({ value: s.id, label: s.name, description: s.area }))}
                  value={values.siteIds}
                  onChange={(v) => set("siteIds", v)}
                  invalid={!!errors.siteIds}
                  describedBy={describe("siteIds", true)}
                  defaultOpen={siteDropdownOpen}
                  defaultQuery={siteSearchQuery}
                />
              </Field>
              <Field id="days" label="วันที่สะดวก" required group error={errors.days}>
                <div className="grid grid-cols-7 gap-1.5 @3xl:gap-2">
                  {DAYS.map((d) => (
                    <Chip key={d} label={d} checked={values.days.includes(d)} onChange={(on) => set("days", toggle(values.days, d, on))} />
                  ))}
                </div>
              </Field>
              <Field id="timeSlots" label="ช่วงเวลาที่สะดวก" required group error={errors.timeSlots}>
                <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
                  {TIME_SLOTS.map((slot) => (
                    <Chip key={slot.id} label={slot.label} sub={slot.hint} checked={values.timeSlots.includes(slot.id)} onChange={(on) => set("timeSlots", toggle(values.timeSlots, slot.id, on))} />
                  ))}
                </div>
              </Field>
              <Field id="experience" label="ประสบการณ์ทำงานที่เกี่ยวข้อง" error={errors.experience} hint={`${values.experience.length}/${EXPERIENCE_MAX} ตัวอักษร`}>
                <textarea id="experience" rows={3} maxLength={EXPERIENCE_MAX} placeholder={example("เคยเป็นพนักงานเสิร์ฟร้านกาแฟ 1 ปี")} className="textarea w-full text-[15px]" value={values.experience} onChange={(e) => set("experience", e.target.value)} aria-describedby={describe("experience", true)} />
              </Field>
            </div>
          )}

          {step === 3 && (
            <>
              {result && (
                <div role="alert" className={`alert ${result.kind === "network" ? "alert-error" : "alert-warning"} rounded-xl border-0 text-sm leading-relaxed`}>
                  {result.kind === "duplicate_pending" && <span>เบอร์ {values.phone} ส่งใบสมัครไว้แล้ว อยู่ระหว่างพิจารณา ไม่ต้องส่งซ้ำ HR จะติดต่อกลับ</span>}
                  {result.kind === "already_employee" && (
                    <span>
                      เบอร์นี้เป็นพนักงานในระบบอยู่แล้ว{" "}
                      <a href={timeclockLoginUrl} className="link font-semibold">
                        เข้าสู่ระบบลงเวลา
                      </a>
                    </span>
                  )}
                  {result.kind === "invalid" && (
                    <div>
                      <p>ส่งใบสมัครไม่ได้ ข้อมูลบางส่วนไม่ถูกต้อง กด &quot;แก้ไข&quot; แล้วส่งอีกครั้ง</p>
                      <ul className="mt-1 list-disc pl-5">
                        {result.messages.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.kind === "rate_limited" && <span>ส่งใบสมัครหลายครั้งเกินไป รอสักครู่แล้วกดส่งอีกครั้ง ข้อมูลที่กรอกไว้ยังอยู่</span>}
                  {result.kind === "network" && <span>ส่งใบสมัครไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วกดส่งอีกครั้ง ข้อมูลที่กรอกไว้ยังอยู่</span>}
                </div>
              )}

              <div className="grid gap-4 @3xl:grid-cols-2">
                <ReviewSection title="ข้อมูลส่วนตัวและการติดต่อ" onEdit={() => setStep(1)}>
                  <ReviewRow label="ชื่อ-นามสกุล" value={`${values.firstName} ${values.lastName}${values.nickname ? ` (${values.nickname})` : ""}`} />
                  <ReviewRow label="วันเกิด" value={values.birthDate ? thaiLongDate(values.birthDate) : "-"} />
                  <ReviewRow label="เลขบัตรประชาชน" value={formatIdCard(values.idCard)} />
                  <ReviewRow label="เชื้อชาติ / สัญชาติ" value={`${values.race} / ${values.nationality}`} />
                  <ReviewRow label="ศาสนา" value={values.religion} />
                  <ReviewRow label="เบอร์โทร" value={values.phone} />
                  <ReviewRow label="อีเมล" value={values.email} />
                  <ReviewRow label="ที่อยู่" value={formatAddress(addressData, values)} />
                  <ReviewRow label="พาหนะส่วนตัว" value={values.hasVehicle === "yes" ? `มี (${values.vehicle})` : values.hasVehicle === "no" ? "ไม่มี" : "-"} />
                </ReviewSection>
                <ReviewSection title="ความพร้อมทำงาน" onEdit={() => setStep(2)}>
                  <ReviewRow label="สถานที่" value={values.siteIds.map(siteName).join(", ")} />
                  <ReviewRow label="วัน" value={values.days.join(" ")} />
                  <ReviewRow label="ช่วงเวลา" value={TIME_SLOTS.filter((s) => values.timeSlots.includes(s.id)).map((s) => s.label).join(", ")} />
                  {values.experience && <ReviewRow label="ประสบการณ์" value={values.experience} />}
                </ReviewSection>
              </div>

              <label className={`flex cursor-pointer items-start gap-3 rounded-box border bg-base-100 p-4 text-sm leading-relaxed ${errors.consent ? "border-red-600" : "border-base-300"}`}>
                {/* One line tall, so the box sits on the middle of the first line of text however many lines it wraps to. */}
                <span className="flex h-lh shrink-0 items-center">
                  <input type="checkbox" className="checkbox checkbox-primary" checked={values.consent} onChange={(e) => set("consent", e.target.checked)} aria-invalid={!!errors.consent || undefined} aria-describedby={describe("consent")} />
                </span>
                <span>
                  ข้าพเจ้ายินยอมให้บริษัทเก็บและใช้ข้อมูลในใบสมัครนี้เพื่อพิจารณารับเข้าทำงาน หากไม่ได้รับคัดเลือก ข้อมูลจะถูกลบภายใน 1 ปี
                  <span className="text-red-700"> *</span>
                </span>
              </label>
              {errors.consent && (
                <p id="consent-error" className="-mt-3 text-sm font-medium text-red-700">
                  {errors.consent}
                </p>
              )}
            </>
          )}
        </div>

        <div className="sticky bottom-0 flex gap-3 border-t border-base-300 bg-base-100 px-5 pb-6 pt-3 @3xl:static @3xl:justify-end @3xl:px-10 @3xl:py-6">
          {step > 1 && (
            <button type="button" className="btn h-13 flex-1 border-base-300 bg-base-100 @3xl:w-40 @3xl:flex-none" onClick={() => setStep((step - 1) as Step)} disabled={submitting}>
              ย้อนกลับ
            </button>
          )}
          <button type="submit" className="btn btn-primary h-13 flex-[2] text-base @3xl:w-48 @3xl:flex-none" disabled={submitting}>
            {submitting && <span className="loading loading-spinner loading-sm" />}
            {step < 3 ? "ถัดไป" : submitting ? "กำลังส่ง…" : "ส่งใบสมัคร"}
          </button>
        </div>
      </form>
    </Card>
  );
}

/** Full-bleed on phones; a centred card on wide screens. */
function Card({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col @3xl:px-8 @3xl:py-12">
      <div className="flex flex-1 flex-col bg-base-100 @3xl:mx-auto @3xl:w-full @3xl:max-w-4xl @3xl:flex-none @3xl:rounded-box @3xl:border @3xl:border-base-300 @3xl:shadow-sm">
        {children}
      </div>
    </div>
  );
}

function ReviewSection({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">{title}</h3>
        <button type="button" className="btn btn-ghost btn-sm min-h-11 text-primary" onClick={onEdit}>
          แก้ไข
        </button>
      </div>
      <dl className="flex flex-col gap-1.5 text-sm">{children}</dl>
    </section>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  );
}

function SuccessView({ applicationNo, name }: { applicationNo: string; name: string }) {
  return (
    <Card>
      <div className="flex flex-col gap-6 px-6 pb-8 pt-16 @3xl:px-12 @3xl:py-12">
        <div className="flex size-20 items-center justify-center rounded-full bg-success text-success-content">
          <svg role="img" aria-label="สำเร็จ" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="size-11">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-[26px] font-bold leading-tight @3xl:text-3xl">ส่งใบสมัครแล้ว{name ? ` ขอบคุณคุณ${name}` : ""}</h1>
          <p className="text-[15px] text-muted">เก็บเลขที่ใบสมัครไว้ใช้อ้างอิงเวลาติดต่อ HR</p>
        </div>
        <div className="grid gap-6 @3xl:grid-cols-2 @3xl:items-start">
          <div className="rounded-box bg-base-200 p-5 text-center">
            <p className="text-sm text-muted">เลขที่ใบสมัคร</p>
            <p className="font-mono text-2xl font-bold tracking-wider">{applicationNo}</p>
          </div>
          <section className="flex flex-col gap-3">
            <h2 className="font-semibold">ขั้นตอนถัดไป</h2>
            <ol className="flex flex-col gap-3 text-[15px] leading-relaxed">
              {[
                "HR จะติดต่อกลับทางเบอร์โทรภายใน 3 วันทำการ",
                "ถ้าผ่านการคัดเลือก คุณจะได้อีเมลลิงก์สำหรับตั้ง PIN",
                "ตั้ง PIN แล้วเริ่มลงเวลาทำงานผ่านมือถือได้ทันที",
              ].map((text, i) => (
                <li key={text} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-content">{i + 1}</span>
                  {text}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </Card>
  );
}

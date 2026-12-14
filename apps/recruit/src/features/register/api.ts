import type { RegisterResult, Site } from "./RegisterScreen";
import type { Province } from "./thai-address";
import { DAYS, type RegisterValues } from "./validation";

/** Django API (apps/api). Set NEXT_PUBLIC_API_URL when it is not on localhost:8000. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

/** The API names days mon–sun; the form shows จ.–อา. in the same order. */
const DAY_CODES = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export interface RegisterData {
  sites: Site[];
  addressData: Province[];
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

/** Sites that are hiring and the address tree. Rejects when the API cannot be reached. */
export async function loadRegisterData(): Promise<RegisterData> {
  const [sites, addressData] = await Promise.all([
    getJson<Site[]>("/api/recruit/sites/"),
    getJson<Province[]>("/api/recruit/address/"),
  ]);
  return { sites, addressData };
}

/** Form values in the shape POST /api/recruit/applications/ takes. */
export function toPayload(v: RegisterValues) {
  return {
    first_name: v.firstName.trim(),
    last_name: v.lastName.trim(),
    nickname: v.nickname.trim(),
    phone: v.phone,
    email: v.email.trim(),
    birth_date: v.birthDate,
    id_card: v.idCard,
    race: v.race.trim(),
    nationality: v.nationality.trim(),
    religion: v.religion.trim(),
    address_line1: v.addressLine1.trim(),
    address_line2: v.addressLine2.trim(),
    province_id: v.provinceId,
    district_id: v.districtId,
    subdistrict_id: v.subdistrictId,
    zipcode: v.zipcode,
    has_vehicle: v.hasVehicle === "" ? null : v.hasVehicle === "yes",
    vehicle: v.hasVehicle === "yes" ? v.vehicle.trim() : "",
    site_ids: v.siteIds,
    days: v.days.map((d) => DAY_CODES[DAYS.indexOf(d)]),
    time_slots: v.timeSlots,
    experience: v.experience,
    consent: v.consent,
  };
}

/** Every message in a DRF error body, whatever the nesting ({field: [msg]} or {field: {0: [msg]}}). */
function messages(body: unknown): string[] {
  if (typeof body === "string") return [body];
  if (Array.isArray(body)) return body.flatMap(messages);
  if (body && typeof body === "object") return Object.values(body).flatMap(messages);
  return [];
}

/** Send the application and turn the response into what the form shows. Never throws. */
export async function submitApplication(values: RegisterValues): Promise<RegisterResult> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/recruit/applications/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toPayload(values)),
    });
  } catch {
    return { kind: "network" };
  }
  const body = await res.json().catch(() => null);
  if (res.status === 201) return { kind: "success", applicationNo: body.application_no };
  if (res.status === 409 && (body?.code === "duplicate_pending" || body?.code === "already_employee")) return { kind: body.code };
  if (res.status === 429) return { kind: "rate_limited" };
  // The form checks the same rules first, so this is rare: a site stopped hiring, or the address list changed.
  if (res.status === 400) return { kind: "invalid", messages: [...new Set(messages(body))] };
  return { kind: "network" };
}

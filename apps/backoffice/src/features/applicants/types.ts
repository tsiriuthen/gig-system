/** See docs/requirements/backoffice/applicants.md */
export type ApplicantStatus = "reviewing" | "awaiting_approval" | "hired" | "rejected";

export const APPLICANT_STATUS: Record<ApplicantStatus, { label: string; tone: string }> = {
  reviewing: { label: "กำลังพิจารณา", tone: "bg-sky-100 text-sky-900" },
  awaiting_approval: { label: "รอผู้บริหารอนุมัติ", tone: "bg-amber-100 text-amber-900" },
  hired: { label: "รับ", tone: "bg-green-100 text-green-900" },
  rejected: { label: "ไม่รับ", tone: "bg-stone-200 text-stone-800" },
};

export const DAY_LABELS = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];
export const TIME_SLOT_LABELS: Record<string, string> = { morning: "เช้า", afternoon: "บ่าย", evening: "เย็น", night: "กลางคืน" };

export interface Position {
  id: string;
  name: string;
  /** Switched off in Master: not offered for new hires (R16-Q2). */
  inactive?: boolean;
}

/** What HR fills in before sending to the site manager (intake B1). */
export interface Employment {
  siteId: string;
  /** ISO dates */
  start: string;
  end: string;
  positionId: string;
  note?: string;
}

export interface HistoryItem {
  /** ISO date */
  at: string;
  by: string;
  text: string;
}

export interface Applicant {
  id: string;
  /** e.g. RC-2569-00123 */
  no: string;
  firstName: string;
  lastName: string;
  nickname?: string;
  phone: string;
  email: string;
  /** ISO date */
  birthDate: string;
  /** 13 digits, no dashes. */
  idCard: string;
  /** เชื้อชาติ */
  race: string;
  /** สัญชาติ */
  nationality: string;
  religion: string;
  address: { line1: string; line2?: string; subdistrict: string; district: string; province: string; zip: string };
  hasVehicle: boolean;
  /** What the vehicle is, when hasVehicle. */
  vehicle?: string;
  /** Site ids the applicant picked, in their order. */
  preferredSites: string[];
  /** Indexes into DAY_LABELS. */
  days: number[];
  /** Keys of TIME_SLOT_LABELS. */
  times: string[];
  experience?: string;
  /** ISO date the application came in. */
  appliedAt: string;
  status: ApplicantStatus;
  /** ISO date the application reached its current status: how long it has been waiting. */
  since: string;
  employment?: Employment;
  /** Set when a site manager sent it back to HR (intake R4-Q1). */
  returned?: { by: string; reason: string; at: string };
  rejectReason?: string;
  employeeCode?: string;
  /** The PIN setup email sent on approval, once hired (B3). */
  pinEmail?: { sent: boolean; to: string };
  /** The employee has set their PIN: no new link needed. */
  pinSet?: boolean;
  history: HistoryItem[];
  /** What the signed-in user may do now, from the API. Missing (sample data): worked out from the role. */
  actions?: ApplicantActionName[];
}

export type ApplicantActionName = "send" | "reject" | "recall" | "approve" | "return" | "resend_pin_email";

/** Whole days between two ISO dates. */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export const waitLabel = (days: number) => (days <= 0 ? "วันนี้" : `${days} วัน`);

/** Age in full years on a given ISO date. */
export function ageOn(birth: string, on: string) {
  const [by, bm, bd] = birth.split("-").map(Number);
  const [y, m, d] = on.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

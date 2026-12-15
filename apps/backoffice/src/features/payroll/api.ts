import { ApiError, get, post } from "../api/client";
import type { Position } from "../applicants/types";
import type { PayApproval } from "./pay";
import type { PayAction } from "./PayrollScreen";

const BASE = "/api/backoffice/payroll/";

interface ApiApproval {
  code: string; month: string; doc_no: string; minutes: number; wage: string; at: string; by: string;
  lines: { date: string; in: string; out: string; break_minutes: number; minutes: number; rate: string; wage: string }[];
  revoked: { at: string; by: string; reason: string } | null;
}
interface ApiData { approvals: ApiApproval[]; positions: Position[] }

const fromApi = (a: ApiApproval): PayApproval => ({
  code: a.code, month: a.month, docNo: a.doc_no, minutes: a.minutes, wage: Number(a.wage), at: a.at, by: a.by,
  lines: a.lines.map((l) => ({
    date: l.date, in: l.in, out: l.out, breakMinutes: l.break_minutes, minutes: l.minutes, rate: Number(l.rate), wage: Number(l.wage),
  })),
  revoked: a.revoked ?? undefined,
});

export async function loadPayroll() {
  const d = await get<ApiData>(BASE);
  return { approvals: d.approvals.map(fromApi), positions: d.positions };
}

function message(e: unknown) {
  if (!(e instanceof ApiError) || e.status === 0) return "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  if (typeof e.body.detail === "string") return e.body.detail;
  const first = Object.values(e.body).flat()[0];
  return typeof first === "string" ? first : e.message;
}

/** Approve or revoke; resolves with every approval. Download is done in the browser (print to PDF). */
export function runPayAction(code: string, month: string, a: PayAction): Promise<PayApproval[]> | undefined {
  if (a.type === "download") return undefined;
  const body = a.type === "approve" ? { code, month, minutes: a.minutes } : { code, month, reason: a.reason };
  return post<ApiData>(`${BASE}${a.type}/`, body).then(
    (d) => d.approvals.map(fromApi),
    (e) => { throw new Error(message(e)); },
  );
}

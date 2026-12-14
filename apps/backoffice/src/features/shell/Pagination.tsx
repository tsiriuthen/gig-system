import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

export const PAGE_SIZES = [10, 20, 50];

/** Page numbers to show, with "…" gaps: 1 … 4 5 6 … 10 */
export function pageItems(current: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const around = [current - 1, current, current + 1].filter((p) => p > 1 && p < pages);
  if (current <= 3) around.push(2, 3, 4);
  if (current >= pages - 2) around.push(pages - 3, pages - 2, pages - 1);
  const mid = [...new Set(around)].filter((p) => p > 1 && p < pages).sort((a, b) => a - b);
  const out: (number | "gap")[] = [1];
  for (const p of mid) {
    const last = out[out.length - 1];
    if (typeof last === "number" && p - last > 1) out.push("gap");
    out.push(p);
  }
  if (pages - (mid[mid.length - 1] ?? 1) > 1) out.push("gap");
  out.push(pages);
  return out;
}

/** Table footer: "แสดง a–b จาก N", rows per page, and page buttons. Shown even when there is one page. */
export function Pagination({
  from, shown, total, all, unit, page, pages, pageSize, onPage, onPageSize,
}: {
  /** Index of the first row on this page, from 0. */
  from: number;
  shown: number;
  total: number;
  /** Everything before filtering; shown only when it differs from `total`. */
  all?: number;
  /** e.g. "คน", "ใบ" */
  unit: string;
  page: number;
  pages: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}) {
  return (
    <nav aria-label="เลือกหน้า" className="flex flex-wrap items-center gap-4 border-t border-base-300 px-5 py-3 text-sm">
      <span className="text-muted">
        แสดง <span className="font-semibold text-base-content tabular-nums">{from + 1}–{from + shown}</span> จาก{" "}
        <span className="font-semibold text-base-content tabular-nums">{total}</span> {unit}
        {all !== undefined && all !== total && <> · ทั้งหมด {all} {unit}</>}
      </span>

      <label className="ml-auto flex items-center gap-2 text-muted">
        แถวต่อหน้า
        <select className="select select-xs w-16" value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
          {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>

      <div className="join">
        <button type="button" className="btn btn-sm join-item" aria-label="หน้าก่อน" disabled={page === 1} onClick={() => onPage(page - 1)}>
          <ChevronLeftIcon className="size-4" />
        </button>
        {pageItems(page, pages).map((p, i) =>
          p === "gap" ? (
            <span key={`gap${i}`} className="btn btn-sm join-item btn-disabled pointer-events-none" aria-hidden="true">…</span>
          ) : (
            <button
              key={p}
              type="button"
              className={`btn btn-sm join-item min-w-9 tabular-nums ${p === page ? "btn-primary" : ""}`}
              aria-current={p === page ? "page" : undefined}
              aria-label={`หน้า ${p}`}
              onClick={() => onPage(p)}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" className="btn btn-sm join-item" aria-label="หน้าถัดไป" disabled={page === pages} onClick={() => onPage(page + 1)}>
          <ChevronRightIcon className="size-4" />
        </button>
      </div>
    </nav>
  );
}

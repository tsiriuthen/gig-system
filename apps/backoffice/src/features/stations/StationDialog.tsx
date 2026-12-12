"use client";

import { useEffect, useState } from "react";
import { XIcon } from "../shell/icons";
import { CODE_HOURS, NAME_MAX, stationErrors, type Station } from "./types";

export interface StationDraft {
  siteId: string;
  name: string;
}

/** The code to show once, and for which device (R13-Q3). */
export interface ShownCode {
  stationId: string;
  code: string;
}

function Frame({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-6" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="station-dialog-title" className="w-full max-w-md space-y-4 rounded-box bg-base-100 p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <h2 id="station-dialog-title" className="flex-1 text-lg font-semibold">{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label="ปิด" onClick={onClose}><XIcon className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Add a Station: pick the site and name the device, then get its setup code (R13-Q2). */
export function AddStationDialog({
  sites, stations, initialDraft, showErrors = false, onCreate, onClose,
}: {
  /** Open sites only: a closed site can't get devices. */
  sites: { id: string; name: string }[];
  stations: Station[];
  initialDraft?: Partial<StationDraft>;
  showErrors?: boolean;
  onCreate: (d: StationDraft) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<StationDraft>({ siteId: "", name: "", ...initialDraft });
  const [tried, setTried] = useState(showErrors);
  const errors = stationErrors(draft, stations);
  const shown = tried ? errors : { site: "", name: "" };

  return (
    <Frame title="เพิ่มเครื่อง Station" onClose={onClose}>
      <form
        noValidate
        aria-label="เพิ่มเครื่อง Station"
        className="space-y-4"
        onSubmit={(ev) => { ev.preventDefault(); setTried(true); if (!errors.site && !errors.name) onCreate(draft); }}
      >
        <label className="block text-sm">
          <span className="mb-1 block font-medium">สาขา <span className="text-red-700" aria-hidden="true">*</span></span>
          <select className={`select select-sm w-full ${shown.site ? "select-error" : ""}`} value={draft.siteId} onChange={(e) => setDraft({ ...draft, siteId: e.target.value })}>
            <option value="">เลือกสาขา</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {shown.site && <span className="mt-1 block text-red-700">{shown.site}</span>}
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">ชื่อเครื่อง <span className="text-red-700" aria-hidden="true">*</span></span>
          <input
            className={`input input-sm w-full ${shown.name ? "input-error" : ""}`}
            value={draft.name}
            maxLength={NAME_MAX + 10}
            placeholder="เช่น หน้าร้าน, ห้องพนักงาน"
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
          {shown.name
            ? <span className="mt-1 block text-red-700">{shown.name}</span>
            : <span className="mt-1 block text-muted">บอกว่าเครื่องตั้งอยู่ตรงไหน ใช้ในรายการลงเวลาและรายงาน</span>}
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>ยกเลิก</button>
          <button type="submit" className="btn btn-primary btn-sm">สร้างรหัสตั้งค่า</button>
        </div>
      </form>
    </Frame>
  );
}

/** The setup code, shown only here (R13-Q3). Closing the dialog hides it for good. */
export function CodeDialog({
  code, station, siteName, setupUrl, expiresLabel, initialCopied = false, onClose,
}: {
  code: string;
  station: Station;
  siteName: string;
  setupUrl: string;
  expiresLabel: string;
  initialCopied?: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(initialCopied);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Frame title={`รหัสตั้งค่า · ${station.name} ${siteName}`} onClose={onClose}>
      <div className="rounded-box bg-base-200 px-4 py-5 text-center">
        <p className="font-mono text-3xl font-semibold tracking-[0.2em] tabular-nums" aria-label={`รหัส ${code.split("").join(" ")}`}>{code}</p>
        <button type="button" className="btn btn-ghost btn-xs mt-2 text-primary" onClick={copy}>{copied ? "คัดลอกแล้ว" : "คัดลอกรหัส"}</button>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>บนเครื่องคอมของสาขา เปิด <span className="font-medium">{setupUrl}</span></li>
        <li>กรอกรหัสนี้ เครื่องจะผูกกับ{siteName}และแสดง QR ให้พนักงานสแกน</li>
      </ol>
      <div role="alert" className="rounded-box bg-amber-50 px-4 py-3 text-sm text-amber-900">
        รหัสนี้แสดงครั้งเดียว ใช้ได้ครั้งเดียว และหมดอายุ{expiresLabel} ({CODE_HOURS} ชั่วโมง) ถ้าลืม ให้สร้างรหัสใหม่จากรายการ
      </div>
      <div className="flex justify-end">
        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>เสร็จแล้ว</button>
      </div>
    </Frame>
  );
}

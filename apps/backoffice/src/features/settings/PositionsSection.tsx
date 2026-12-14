"use client";

import { useState } from "react";
import { ConfirmDialog } from "../shell/ConfirmDialog";
import { IconButton } from "../shell/IconButton";
import { EyeIcon, EyeOffIcon, PencilIcon, PlusIcon } from "../shell/icons";
import { NAME_MAX, positionError, type MasterPosition } from "./types";
import { card } from "./Dialog";

export type PositionAction =
  | { type: "add"; name: string }
  | { type: "rename"; id: string; name: string }
  | { type: "deactivate"; id: string }
  | { type: "activate"; id: string };

/** Job positions for hiring (R2-Q7). One in use is switched off, not deleted (R16-Q2). */
export function PositionsSection({
  positions, inUse, initialName = "", initialEdit, initialConfirm, showErrors = false, onAction,
}: {
  positions: MasterPosition[];
  /** People working in each position now. */
  inUse: Record<string, number>;
  initialName?: string;
  initialEdit?: { id: string; name: string };
  initialConfirm?: string;
  showErrors?: boolean;
  onAction: (a: PositionAction, toast: string) => void;
}) {
  const [name, setName] = useState(initialName);
  const [tried, setTried] = useState(showErrors && !initialEdit);
  const [edit, setEdit] = useState(initialEdit);
  const [editTried, setEditTried] = useState(showErrors && !!initialEdit);
  const [confirm, setConfirm] = useState(initialConfirm);

  const error = positionError(name, positions);
  const editError = edit ? positionError(edit.name, positions, edit.id) : "";
  const sorted = [...positions].sort((a, b) => Number(!!a.inactive) - Number(!!b.inactive) || a.name.localeCompare(b.name, "th"));
  const target = positions.find((p) => p.id === confirm);

  const add = () => {
    setTried(true);
    if (error) return;
    onAction({ type: "add", name: name.trim() }, `เพิ่มตำแหน่ง${name.trim()}แล้ว อย่าลืมตั้งค่าแรงของแต่ละสาขา`);
    setName("");
    setTried(false);
  };
  const save = () => {
    if (!edit) return;
    setEditTried(true);
    if (editError) return;
    const old = positions.find((p) => p.id === edit.id)!;
    if (old.name !== edit.name.trim()) onAction({ type: "rename", id: edit.id, name: edit.name.trim() }, `เปลี่ยนชื่อ${old.name}เป็น${edit.name.trim()}แล้ว`);
    setEdit(undefined);
    setEditTried(false);
  };

  return (
    <section aria-labelledby="positions-title" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="positions-title" className="text-lg font-semibold">ตำแหน่งงาน</h2>
        <p className="text-sm text-muted">HR เลือกตอนกรอกข้อมูลการจ้าง ตำแหน่งที่ปิดใช้งานไม่ขึ้นให้เลือก แต่คนที่อยู่ในตำแหน่งนั้นไม่เปลี่ยน</p>
      </div>

      <form noValidate aria-label="เพิ่มตำแหน่ง" className="flex items-start gap-2" onSubmit={(ev) => { ev.preventDefault(); add(); }}>
        <label className="w-80 text-sm">
          <span className="sr-only">ชื่อตำแหน่งใหม่</span>
          <input className={`input input-sm w-full ${tried && error ? "input-error" : ""}`} placeholder="ชื่อตำแหน่งใหม่ เช่น บาริสต้า" maxLength={NAME_MAX + 10} value={name} onChange={(e) => setName(e.target.value)} />
          {tried && error && <span className="mt-1 block text-red-700">{error}</span>}
        </label>
        <button type="submit" className="btn btn-primary btn-sm gap-1.5"><PlusIcon className="size-4" />เพิ่มตำแหน่ง</button>
      </form>

      <div className={card}>
        <table className="table">
          <thead><tr className="border-base-300 text-muted"><th>ตำแหน่ง</th><th className="text-right">พนักงานตอนนี้</th><th>สถานะ</th><th><span className="sr-only">จัดการ</span></th></tr></thead>
          <tbody>
            {sorted.map((p) => (
              <tr key={p.id} className={`border-base-300 ${p.inactive ? "text-muted" : ""}`}>
                <td>
                  {edit?.id === p.id ? (
                    <form noValidate aria-label={`เปลี่ยนชื่อ${p.name}`} className="flex items-start gap-2" onSubmit={(ev) => { ev.preventDefault(); save(); }}>
                      <label className="w-64">
                        <span className="sr-only">ชื่อตำแหน่ง</span>
                        <input autoFocus className={`input input-sm w-full ${editTried && editError ? "input-error" : ""}`} value={edit.name} maxLength={NAME_MAX + 10}
                          onChange={(e) => setEdit({ ...edit, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") setEdit(undefined); }} />
                        {editTried && editError && <span className="mt-1 block text-sm text-red-700">{editError}</span>}
                      </label>
                      <button type="submit" className="btn btn-primary btn-sm">บันทึก</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(undefined)}>ยกเลิก</button>
                    </form>
                  ) : <span className="font-medium">{p.name}</span>}
                </td>
                <td className="text-right tabular-nums">{inUse[p.id] ?? 0} คน</td>
                <td><span className={`badge badge-sm whitespace-nowrap border-0 ${p.inactive ? "bg-base-200 text-muted" : "bg-green-100 text-green-800"}`}>{p.inactive ? "ปิดใช้งาน" : "ใช้งาน"}</span></td>
                <td className="whitespace-nowrap text-right">
                  {edit?.id !== p.id && (
                    <>
                      <IconButton label="เปลี่ยนชื่อ" icon={PencilIcon} onClick={() => { setEdit({ id: p.id, name: p.name }); setEditTried(false); }} />
                      {p.inactive
                        ? <IconButton label="เปิดใช้งาน" icon={EyeIcon} onClick={() => onAction({ type: "activate", id: p.id }, `เปิดใช้งาน${p.name}แล้ว`)} />
                        : <IconButton label="ปิดใช้งาน" icon={EyeOffIcon} tone="danger" onClick={() => setConfirm(p.id)} />}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {target && (
        <ConfirmDialog
          tone="warning"
          title={`ปิดใช้งานตำแหน่ง${target.name}?`}
          consequences={[
            "HR เลือกตำแหน่งนี้ตอนจ้างใหม่หรือต่อช่วงจ้างไม่ได้ และไม่ขึ้นในหน้าค่าแรง",
            inUse[target.id] ? `พนักงาน ${inUse[target.id]} คนที่อยู่ในตำแหน่งนี้ยังทำงานและได้ค่าแรงเท่าเดิม` : "ตอนนี้ไม่มีพนักงานในตำแหน่งนี้",
            "ประวัติและรายงานยังแสดงชื่อตำแหน่งเดิม เปิดใช้งานคืนได้",
          ]}
          confirmLabel="ปิดใช้งาน"
          onConfirm={() => { setConfirm(undefined); onAction({ type: "deactivate", id: target.id }, `ปิดใช้งานตำแหน่ง${target.name}แล้ว`); }}
          onCancel={() => setConfirm(undefined)}
        />
      )}
    </section>
  );
}

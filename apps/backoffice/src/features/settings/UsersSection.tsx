"use client";

import Link from "next/link";
import { IconButton } from "../shell/IconButton";
import { useState } from "react";
import { ConfirmDialog } from "../shell/ConfirmDialog";
import { BuildingIcon, LockIcon, MailIcon, PlusIcon, SearchIcon, ShieldIcon, UnlockIcon } from "../shell/icons";
import { Pagination } from "../shell/Pagination";
import { roleLabel, type Role } from "../shell/nav";
import { thaiDate } from "../dashboard/thaiDate";
import type { SiteInfo } from "../sites/types";
import { Dialog, Field, card } from "./Dialog";
import { USER_STATUS, activeAdmins, dateLabel, userStatus, type BackofficeUser, type UserCandidate } from "./types";

export type UserAction =
  | { type: "add"; code: string; role: Role }
  | { type: "role"; code: string; role: Role }
  | { type: "resend"; code: string }
  | { type: "disable"; code: string }
  | { type: "enable"; code: string };

type Confirm = { kind: "role" | "disable" | "enable"; code: string };

/** Backoffice logins: add HR or admins from permanent employees, change role, close an account (settings.md). */
export function UsersSection({
  me, today, users, candidates, sites, initialAdd = false, initialConfirm, initialQuery = "", showErrors = false, onAction,
}: {
  /** The signed-in admin's employee code: can't disable or demote themself. */
  me: string;
  today: string;
  users: BackofficeUser[];
  candidates: UserCandidate[];
  sites: SiteInfo[];
  initialAdd?: boolean;
  initialConfirm?: Confirm;
  initialQuery?: string;
  showErrors?: boolean;
  onAction: (a: UserAction, toast: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [roleFilter, setRoleFilter] = useState<Role | "all">("all");
  const [adding, setAdding] = useState(initialAdd);
  const [confirm, setConfirm] = useState<Confirm | undefined>(initialConfirm);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const managed = (code: string) => sites.filter((s) => !s.closed && s.managers.includes(code)).map((s) => s.name);
  const admins = activeAdmins(users);
  const isLastAdmin = (u: BackofficeUser) => u.role === "admin" && !u.disabled && admins.length <= 1;

  const q = query.trim().toLowerCase();
  const order = { active: 0, invited: 1, disabled: 2 };
  const shown = users
    .filter((u) => roleFilter === "all" || u.role === roleFilter)
    .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.code.toLowerCase().includes(q))
    .sort((a, b) => order[userStatus(a)] - order[userStatus(b)] || a.role.localeCompare(b.role) || a.name.localeCompare(b.name, "th"));
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const rows = shown.slice(from, from + pageSize);

  const target = confirm && users.find((u) => u.code === confirm.code);
  const otherRole = (r: Role): Role => (r === "admin" ? "hr" : "admin");

  return (
    <section aria-labelledby="users-title" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="users-title" className="text-lg font-semibold">ผู้ใช้ backoffice</h2>
        <p className="text-sm text-muted">ทุกบัญชีเป็นของพนักงานประจำ ผู้บริหารสาขาเพิ่มจากหน้าสถานที่</p>
        <button type="button" className="btn btn-primary btn-sm ml-auto gap-1.5" onClick={() => setAdding(true)}><PlusIcon className="size-4" />เพิ่มผู้ใช้</button>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center gap-3 border-b border-base-300 p-3">
          <label className="input input-sm w-72">
            <SearchIcon className="size-4 text-muted" />
            <input type="search" aria-label="ค้นหาผู้ใช้" placeholder="ค้นหาชื่อ อีเมล หรือรหัส" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
          </label>
          <select aria-label="role" className="select select-sm w-44" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value as Role | "all"); setPage(1); }}>
            <option value="all">ทุก role</option>
            {(["admin", "hr", "manager"] as Role[]).map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
          </select>
        </div>

        {shown.length === 0 ? (
          <div className="px-5 py-14 text-center text-sm text-muted">
            <p>ไม่พบผู้ใช้ที่ตรงกับ &quot;{query}&quot;</p>
            <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => { setQuery(""); setRoleFilter("all"); }}>ล้างการค้นหา</button>
          </div>
        ) : (
          <>
            <table className="table">
              <thead>
                <tr className="border-base-300 text-muted"><th>ผู้ใช้</th><th>role</th><th>สาขาที่เห็น</th><th>สถานะ</th><th>เข้าระบบล่าสุด</th><th><span className="sr-only">จัดการ</span></th></tr>
              </thead>
              <tbody>
                {rows.map((u) => {
                  const st = userStatus(u);
                  const sitesOf = managed(u.code);
                  return (
                    <tr key={u.code} className={`border-base-300 ${u.disabled ? "text-muted" : ""}`}>
                      <td>
                        <span className="font-medium">{u.name}</span>{u.code === me && <span className="text-muted"> (คุณ)</span>}
                        <div className="text-xs text-muted">{u.email}</div>
                      </td>
                      <td className="whitespace-nowrap">{roleLabel[u.role]}</td>
                      <td className="max-w-48">
                        {u.role !== "manager" ? "ทุกสาขา"
                          : sitesOf.length ? sitesOf.join(", ")
                            : <span className="text-amber-900">ไม่มีสาขาที่ดูแล</span>}
                      </td>
                      <td>
                        <span className={`badge badge-sm whitespace-nowrap border-0 ${USER_STATUS[st].tone}`}>{USER_STATUS[st].label}</span>
                        {st === "invited" && u.inviteSentAt && <div className="text-xs text-muted">ส่งอีเมล {dateLabel(u.inviteSentAt, today)}</div>}
                        {u.disabled && <div className="text-xs text-muted">{dateLabel(u.disabled.at, today)} โดย {u.disabled.by}</div>}
                      </td>
                      <td className="whitespace-nowrap">{u.lastLoginAt ? (u.lastLoginAt === today ? "วันนี้" : dateLabel(u.lastLoginAt, today)) : <span className="text-muted">ยังไม่เคย</span>}</td>
                      <td>
                        <div className="flex justify-end gap-1">
                        {u.disabled ? (
                          <IconButton label="เปิดบัญชี" icon={UnlockIcon} onClick={() => setConfirm({ kind: "enable", code: u.code })} />
                        ) : (
                          <>
                            {st === "invited" && (
                              <IconButton label="ส่งอีเมลตั้งรหัสผ่านอีกครั้ง" icon={MailIcon} onClick={() => onAction({ type: "resend", code: u.code }, `ส่งอีเมลตั้งรหัสผ่านให้${u.name}อีกครั้งแล้ว`)} />
                            )}
                            {u.role === "manager"
                              ? <IconButton label="แก้สาขาที่ดูแลในหน้าสถานที่" icon={BuildingIcon} href="/sites" />
                              : u.code !== me && !isLastAdmin(u) && (
                                <IconButton label={otherRole(u.role) === "hr" ? "เปลี่ยนเป็น HR" : "เปลี่ยนเป็นแอดมินระบบ"} icon={ShieldIcon} onClick={() => setConfirm({ kind: "role", code: u.code })} />
                              )}
                            {u.code !== me && !isLastAdmin(u) && (
                              <IconButton label="ปิดบัญชี" icon={LockIcon} tone="danger" onClick={() => setConfirm({ kind: "disable", code: u.code })} />
                            )}
                          </>
                        )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination from={from} shown={rows.length} total={shown.length} unit="คน" page={current} pages={pages} pageSize={pageSize}
              onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />
          </>
        )}
      </div>
      {admins.length <= 1 && <p className="text-xs text-muted">มีแอดมินที่ใช้งานอยู่คนเดียว ต้องเพิ่มแอดมินอีกคนก่อนจึงเปลี่ยน role หรือปิดบัญชีของคนนี้ได้</p>}

      {adding && (
        <AddUserDialog
          candidates={candidates}
          showErrors={showErrors}
          onClose={() => setAdding(false)}
          onAdd={(c, role) => {
            setAdding(false);
            onAction({ type: "add", code: c.code, role }, `เพิ่ม${c.name}เป็น${roleLabel[role]}แล้ว ส่งอีเมลตั้งรหัสผ่านไปที่ ${c.email}`);
          }}
        />
      )}

      {target && confirm?.kind === "role" && (
        <ConfirmDialog
          tone="warning"
          title={`เปลี่ยน${target.name}เป็น${roleLabel[otherRole(target.role)]}?`}
          consequences={otherRole(target.role) === "admin"
            ? ["เห็นและแก้ได้ทุกอย่าง รวมถึงผู้ใช้ ข้อมูล Master และอนุมัติค่าแรง", "มีผลตั้งแต่หน้าถัดไปที่เปิด"]
            : ["ไม่เห็นเมนูผู้ใช้และข้อมูล Master และเมนูค่าแรง", "มีผลตั้งแต่หน้าถัดไปที่เปิด"]}
          confirmLabel="เปลี่ยน role"
          onConfirm={() => { setConfirm(undefined); onAction({ type: "role", code: target.code, role: otherRole(target.role) }, `เปลี่ยน${target.name}เป็น${roleLabel[otherRole(target.role)]}แล้ว`); }}
          onCancel={() => setConfirm(undefined)}
        />
      )}
      {target && confirm?.kind === "disable" && (
        <ConfirmDialog
          title={`ปิดบัญชีของ${target.name}?`}
          consequences={[
            "ออกจากระบบทันที และเข้าสู่ระบบไม่ได้อีก",
            "ประวัติสิ่งที่เคยทำยังอยู่ แอดมินเปิดบัญชีคืนได้",
            ...(target.role === "manager" && managed(target.code).length
              ? [`ยังอยู่ในทีมผู้บริหารของ${managed(target.code).join(", ")} เอาออกได้ในหน้าสถานที่`] : []),
          ]}
          confirmLabel="ปิดบัญชี"
          onConfirm={() => { setConfirm(undefined); onAction({ type: "disable", code: target.code }, `ปิดบัญชีของ${target.name}แล้ว`); }}
          onCancel={() => setConfirm(undefined)}
        />
      )}
      {target && confirm?.kind === "enable" && (
        <ConfirmDialog
          tone="warning"
          title={`เปิดบัญชีของ${target.name}?`}
          consequences={[`กลับมาเข้าสู่ระบบได้ด้วยรหัสผ่านเดิม role ${roleLabel[target.role]}`, `ปิดไว้ตั้งแต่ ${thaiDate(target.disabled!.at)}`]}
          confirmLabel="เปิดบัญชี"
          onConfirm={() => { setConfirm(undefined); onAction({ type: "enable", code: target.code }, `เปิดบัญชีของ${target.name}แล้ว`); }}
          onCancel={() => setConfirm(undefined)}
        />
      )}
    </section>
  );
}

function AddUserDialog({ candidates, showErrors, onAdd, onClose }: {
  candidates: UserCandidate[];
  showErrors: boolean;
  onAdd: (c: UserCandidate, role: Role) => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [tried, setTried] = useState(showErrors);
  const errors = { code: code ? "" : "เลือกพนักงาน", role: role ? "" : "เลือก role" };
  const picked = candidates.find((c) => c.code === code);

  return (
    <Dialog title="เพิ่มผู้ใช้" onClose={onClose}>
      {candidates.length === 0 ? (
        <>
          <p className="text-sm text-muted">พนักงานประจำทุกคนมีบัญชีแล้ว เพิ่มพนักงานประจำในหน้าพนักงานก่อน</p>
          <div className="flex justify-end gap-2">
            <Link href="/employees" className="btn btn-outline btn-sm">ไปที่หน้าพนักงาน</Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>ปิด</button>
          </div>
        </>
      ) : (
        <form noValidate aria-label="เพิ่มผู้ใช้" className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); setTried(true); if (picked && role) onAdd(picked, role); }}>
          <Field label="พนักงานประจำ" required error={tried ? errors.code : ""} hint={picked ? `ส่งอีเมลตั้งรหัสผ่านไปที่ ${picked.email}` : "เฉพาะพนักงานประจำที่ยังไม่มีบัญชี"}>
            <select className={`select select-sm w-full ${tried && errors.code ? "select-error" : ""}`} value={code} onChange={(e) => setCode(e.target.value)}>
              <option value="">เลือกพนักงาน</option>
              {candidates.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
            </select>
          </Field>
          <fieldset className="text-sm">
            <legend className="mb-1 font-medium">role <span className="text-red-700" aria-hidden="true">*</span></legend>
            <div className="space-y-2">
              {(["hr", "admin"] as Role[]).map((r) => (
                <label key={r} className="flex items-start gap-2">
                  <input type="radio" name="role" className="radio radio-sm mt-0.5" checked={role === r} onChange={() => setRole(r)} />
                  <span>
                    {roleLabel[r]}
                    <span className="block text-xs text-muted">{r === "hr" ? "ทุกสาขา: ใบสมัคร พนักงาน กะงาน สถานที่ รายงาน" : "ทุกอย่าง รวมถึงผู้ใช้ ข้อมูล Master และค่าแรง"}</span>
                  </span>
                </label>
              ))}
            </div>
            {tried && errors.role && <span className="mt-1 block text-red-700">{errors.role}</span>}
          </fieldset>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>ยกเลิก</button>
            <button type="submit" className="btn btn-primary btn-sm">เพิ่มและส่งอีเมล</button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

import Link from "next/link";
import { KeypadIcon, WifiOffIcon } from "../clock/icons";
import { QrPattern } from "./QrPattern";

export type StationAction = "clock_in" | "clock_out" | "break_start" | "break_end";

export interface StationFeedItem {
  id: string;
  name: string;
  action: StationAction;
  time: string;
  /** "code" when typed at this station instead of scanned. */
  method?: "qr" | "code";
  late?: boolean;
}

export interface StationScreenProps {
  siteName: string;
  stationName: string;
  now: { time: string; date: string };
  /** Current QR token and seconds until it is replaced. */
  qr: { token: string; secondsLeft: number; lifetime?: number };
  /** "offline" hides the QR; "revoked" means HR removed this station. */
  connection: "online" | "offline" | "revoked";
  /** Most recent first. The first item is highlighted when `justScanned`. */
  feed: StationFeedItem[];
  /** Highlight the newest feed item (play the beep) for a few seconds after a scan. */
  justScanned?: boolean;
  /** When offline: how long ago the connection dropped. */
  offlineFor?: string;
}

export const stationActionText: Record<StationAction, string> = {
  clock_in: "เข้างาน",
  clock_out: "ออกงาน",
  break_start: "พักเบรก",
  break_end: "กลับจากเบรก",
};

const actionTone: Record<StationAction, string> = {
  clock_in: "badge-success",
  clock_out: "bg-base-300 text-base-content",
  break_start: "badge-warning",
  break_end: "badge-info",
};

const LEADING_VOWELS = /^[เแโใไ]/;
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.replace(LEADING_VOWELS, "").charAt(0))
    .join("");

export function StationScreen({ siteName, stationName, now, qr, connection, feed, justScanned = false, offlineFor }: StationScreenProps) {
  const lifetime = qr.lifetime ?? 30;
  const [latest, ...rest] = feed;

  if (connection === "revoked") {
    return (
      <div className="flex h-full items-center justify-center bg-base-200 p-12 text-base-content">
        <section role="alert" className="card w-full max-w-xl border border-base-300 bg-base-100">
          <div className="card-body gap-5 p-12">
            <h1 className="text-3xl font-bold">เครื่องนี้ถูกยกเลิกแล้ว</h1>
            <p className="text-lg leading-relaxed text-muted">
              HR ยกเลิกเครื่อง &quot;{stationName}&quot; ของ{siteName}ใน backoffice แล้ว QR จากเครื่องนี้ใช้ลงเวลาไม่ได้ ถ้าต้องใช้เครื่องนี้ต่อ ขอรหัสตั้งค่าใหม่จาก HR
            </p>
            <Link href="/station/setup" className="btn btn-primary h-16 text-xl">
              ตั้งค่าเครื่องใหม่
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const online = connection === "online";

  return (
    <div className="flex h-full flex-col bg-base-200 text-base-content">
      <header className="flex items-center justify-between border-b border-base-300 bg-base-100 px-12 py-6">
        <div className="flex flex-col">
          <span className="text-sm text-muted">จุดลงเวลา · {stationName}</span>
          <span className="text-2xl font-bold">{siteName}</span>
        </div>
        <span className={`badge badge-lg gap-2 border-0 font-semibold ${online ? "badge-success" : "badge-error"}`}>
          <span aria-hidden="true" className={`size-2.5 rounded-full ${online ? "bg-green-600" : "bg-red-600"}`} />
          {online ? "ออนไลน์" : "ออฟไลน์"}
        </span>
      </header>

      {!online && (
        <div role="alert" className="flex items-center gap-4 bg-red-700 px-12 py-4 text-lg text-white">
          <WifiOffIcon className="size-7 shrink-0" />
          <span>
            <span className="font-semibold">เครื่องนี้ไม่ได้เชื่อมต่ออินเทอร์เน็ต{offlineFor ? ` (${offlineFor})` : ""}</span> ตอนนี้ลงเวลาไม่ได้ จะแสดง QR อีกครั้งเมื่อเชื่อมต่อได้ แจ้งหัวหน้างานถ้านานเกิน 5 นาที
          </span>
        </div>
      )}

      <main className="grid min-h-0 flex-1 grid-cols-[1fr_440px] gap-10 px-12 py-8">
        <section className="flex flex-col items-center justify-center gap-5 rounded-3xl bg-base-100 p-8">
          <div className="text-center">
            <p className="text-7xl font-bold tabular-nums tracking-tight">{now.time}</p>
            <p className="mt-2 text-xl text-muted">{now.date}</p>
          </div>

          {online ? (
            <>
              <div className="rounded-3xl border border-base-300 p-4">
                <QrPattern token={qr.token} className="size-72" />
              </div>
              <p className="text-2xl font-semibold">สแกน QR ด้วยมือถือเพื่อลงเวลา</p>
              <div className="flex w-76 flex-col gap-2">
                <progress className="progress progress-primary h-2" value={qr.secondsLeft} max={lifetime} aria-label="เวลาก่อน QR เปลี่ยน" />
                <p className="text-center text-muted">QR เปลี่ยนใหม่ใน {qr.secondsLeft} วินาที</p>
              </div>
            </>
          ) : (
            <div className="flex size-76 flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-base-300 text-center text-muted">
              <WifiOffIcon className="size-16" />
              <p className="text-xl font-semibold">ซ่อน QR ระหว่างออฟไลน์</p>
            </div>
          )}

          <Link
            href="/station/code"
            aria-disabled={!online || undefined}
            className={`btn btn-lg h-16 gap-3 border-base-300 bg-base-100 px-8 text-lg ${online ? "" : "btn-disabled"}`}
          >
            <KeypadIcon className="size-6" />
            ไม่มีโทรศัพท์? พิมพ์รหัสพนักงาน
          </Link>
        </section>

        <aside className="flex min-h-0 flex-col gap-4">
          <h2 className="text-xl font-semibold">ลงเวลาล่าสุด</h2>
          {feed.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-base-300 p-8 text-center text-muted">
              <p className="text-lg font-semibold">ยังไม่มีคนลงเวลาวันนี้</p>
              <p>รายชื่อจะขึ้นที่นี่ทันทีที่มีคนสแกน</p>
            </div>
          ) : (
            <ol aria-live="polite" className="flex min-h-0 flex-col gap-3 overflow-hidden">
              {latest && (
                <li className={`flex items-center gap-4 rounded-3xl p-5 ${justScanned ? "bg-success text-success-content ring-4 ring-green-600/30" : "bg-base-100"}`}>
                  <Avatar name={latest.name} big />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-2xl font-bold">{latest.name}</span>
                    <span className="text-lg">
                      {stationActionText[latest.action]} {latest.late && <span className="font-semibold text-amber-700">(สาย)</span>}
                      {latest.method === "code" && <span className="text-muted"> · พิมพ์รหัส</span>}
                    </span>
                  </div>
                  <span className="text-3xl font-bold tabular-nums">{latest.time}</span>
                </li>
              )}
              {rest.map((item) => (
                <li key={item.id} className="flex items-center gap-3 rounded-2xl bg-base-100 px-4 py-3">
                  <Avatar name={item.name} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{item.name}</span>
                  <span className={`badge border-0 font-semibold ${actionTone[item.action]}`}>{stationActionText[item.action]}</span>
                  <span className="w-14 text-right font-semibold tabular-nums">{item.time}</span>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </main>
    </div>
  );
}

function Avatar({ name, big = false }: { name: string; big?: boolean }) {
  return (
    <div className="avatar avatar-placeholder">
      <div className={`rounded-full bg-secondary text-secondary-content ${big ? "w-16 text-xl" : "w-10"}`}>
        <span className="font-semibold">{initials(name)}</span>
      </div>
    </div>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

export const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const hhmmss = (d: Date) => `${hhmm(d)}:${pad(d.getSeconds())}`;

/** "3:12:45" from milliseconds. */
export function elapsed(ms: number, padHours = false) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  return `${padHours ? pad(h) : h}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** Hours worked, "8.1 ชม.". */
export const hours = (ms: number) => `${(ms / 3_600_000).toFixed(1)} ชม.`;

const parts = (d: Date, month: "short" | "long") =>
  Object.fromEntries(
    new Intl.DateTimeFormat("th-TH-u-ca-buddhist", { weekday: "long", day: "numeric", month, year: "numeric" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );

/** "พฤหัสบดี 4 ธ.ค. 2569" */
export function thaiDate(d: Date, month: "short" | "long" = "short") {
  const p = parts(d, month);
  return `${p.weekday.replace(/^วัน/, "")} ${p.day} ${p.month} ${p.year}`;
}

/** Minutes from "HH:MM" to the time of d; negative when d is earlier. */
export const minutesAfter = (start: string, d: Date) =>
  d.getHours() * 60 + d.getMinutes() - (Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5)));

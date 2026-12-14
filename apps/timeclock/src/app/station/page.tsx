"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DEV_QR_KEY, devScanning } from "@/features/clock/lastScan";
import { StationScreen, type StationFeedItem } from "@/features/station/StationScreen";
import { checkDevice, fetchFeed, fetchQr, useDevice, type FeedEvent, type Qr } from "@/features/station/device";
import { hhmm, hhmmss, thaiDate } from "@/features/demo/time";
import { useNow, useOnline } from "@/features/demo/useNow";

const HIGHLIGHT_MS = 4000;
/** Ask for the next QR this long before the current one stops working, so there is no gap. */
const EARLY_MS = 2000;
const RETRY_MS = 5000;
/** The feed under the QR: how often to ask for new clock-ins. */
const FEED_MS = 3000;

const toItem = (e: FeedEvent): StationFeedItem => ({
  id: String(e.id), name: e.name, action: e.action, time: hhmm(new Date(e.at)),
  method: e.via === "code" ? "code" : "qr", late: e.late || undefined,
});

// The computer at the site: a new QR from the API every 30 seconds, and who just clocked in.
export default function StationPage() {
  const device = useDevice();
  const router = useRouter();
  const now = useNow();
  const { online, offlineSince } = useOnline();
  const [qr, setQr] = useState<Qr>();
  const [failedAt, setFailedAt] = useState<number>();
  const [feed, setFeed] = useState<FeedEvent[]>([]);
  // When the newest item first showed up here: it is highlighted, with the beep, for a few seconds.
  const [newAt, setNewAt] = useState<number>();
  const newest = useRef<number | undefined>(undefined);
  const fetching = useRef(false);

  useEffect(() => {
    if (device.status === "not_registered") router.replace("/station/setup");
  }, [device.status, router]);

  // Next QR when the current one is about to run out; after a failure, try again every few seconds.
  const ready = device.status === "ready" || device.status === "unreachable";
  const due = now !== undefined && ready
    && (failedAt ? now - failedAt >= RETRY_MS : !qr || qr.expiresAt - now <= EARLY_MS);
  useEffect(() => {
    if (!due || fetching.current) return;
    let stop = false;
    fetching.current = true;
    fetchQr().then(async (next) => {
      if (stop) return;
      if (next) {
        setQr(next);
        setFailedAt(undefined);
        if (devScanning) localStorage.setItem(DEV_QR_KEY, next.token);
      } else {
        setFailedAt(Date.now());
        if (device.status === "unreachable") await checkDevice();
      }
      fetching.current = false;
    });
    return () => { stop = true; fetching.current = false; };
  }, [due, device.status]);

  useEffect(() => {
    if (device.status !== "ready") return;
    let stop = false;
    const load = async () => {
      const events = await fetchFeed();
      if (stop || !events) return;
      const top = events[0]?.id;
      // Not on the first load: those were already there.
      if (newest.current !== undefined && top !== undefined && top !== newest.current) setNewAt(Date.now());
      newest.current = top ?? 0;
      setFeed(events);
    };
    load();
    const t = setInterval(load, FEED_MS);
    return () => { stop = true; clearInterval(t); };
  }, [device.status]);

  if (now === undefined || device.status === "loading" || device.status === "not_registered") return null;
  const station = "station" in device ? device.station : undefined;
  if (!station) return null;

  const live = qr && qr.expiresAt > now;
  const connection = device.status === "revoked" ? "revoked" : online && live ? "online" : "offline";
  const since = offlineSince ?? failedAt;
  const offlineMin = since ? Math.max(1, Math.round((now - since) / 60000)) : 1;

  return (
    <div className="h-dvh">
      <StationScreen
        siteName={station.site.name}
        stationName={station.name}
        now={{ time: hhmmss(new Date(now)), date: thaiDate(new Date(now), "long") }}
        qr={{ token: qr?.token ?? "", secondsLeft: live ? Math.ceil((qr.expiresAt - now) / 1000) : 0, lifetime: qr?.lifetime ?? 30 }}
        connection={connection}
        offlineFor={connection === "offline" ? `${offlineMin} นาที` : undefined}
        feed={feed.map(toItem)}
        justScanned={!!newAt && now - newAt < HIGHLIGHT_MS}
      />
    </div>
  );
}

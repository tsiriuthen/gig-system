"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { StationScreen } from "@/features/station/StationScreen";
import { checkDevice, fetchQr, useDevice, type Qr } from "@/features/station/device";
import { useDemo } from "@/features/demo/store";
import { hhmmss, thaiDate } from "@/features/demo/time";
import { useNow, useOnline } from "@/features/demo/useNow";

const HIGHLIGHT_MS = 4000;
/** Ask for the next QR this long before the current one stops working, so there is no gap. */
const EARLY_MS = 2000;
const RETRY_MS = 5000;

// The computer at the site: shows the QR from the API, a new one every 30 seconds.
// The feed of clock-ins is still the demo in this browser until clocking in uses the API.
export default function StationPage() {
  const device = useDevice();
  const s = useDemo();
  const router = useRouter();
  const now = useNow();
  const { online, offlineSince } = useOnline();
  const [qr, setQr] = useState<Qr>();
  const [failedAt, setFailedAt] = useState<number>();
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
      } else {
        setFailedAt(Date.now());
        if (device.status === "unreachable") await checkDevice();
      }
      fetching.current = false;
    });
    return () => { stop = true; fetching.current = false; };
  }, [due, device.status]);

  if (now === undefined || !s || device.status === "loading" || device.status === "not_registered") return null;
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
        feed={s.feed}
        justScanned={!!s.lastFeedAt && now - s.lastFeedAt < HIGHLIGHT_MS}
      />
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { StationScreen } from "@/features/station/StationScreen";
import { useDemo } from "@/features/demo/store";
import { hhmmss, thaiDate } from "@/features/demo/time";
import { useNow, useOnline } from "@/features/demo/useNow";

const LIFETIME = 30;
const HIGHLIGHT_MS = 4000;

// Demo of the computer at the site: the QR changes every 30 seconds; clock-ins from phones in this browser show up in the feed.
export default function StationPage() {
  const s = useDemo();
  const router = useRouter();
  const now = useNow();
  const { online, offlineSince } = useOnline();
  useEffect(() => {
    if (s && !s.station) router.replace("/station/setup");
  }, [s, router]);
  if (!s?.station || now === undefined) return null;

  const sec = Math.floor(now / 1000);
  const offlineMin = offlineSince ? Math.max(1, Math.round((now - offlineSince) / 60000)) : 1;

  return (
    <div className="h-dvh">
      <StationScreen
        siteName={s.station.siteName}
        stationName={s.station.stationName}
        now={{ time: hhmmss(new Date(now)), date: thaiDate(new Date(now), "long") }}
        qr={{ token: `site-siam-${Math.floor(sec / LIFETIME)}`, secondsLeft: LIFETIME - (sec % LIFETIME), lifetime: LIFETIME }}
        connection={online ? "online" : "offline"}
        offlineFor={online ? undefined : `${offlineMin} นาที`}
        feed={s.feed}
        justScanned={!!s.lastFeedAt && now - s.lastFeedAt < HIGHLIGHT_MS}
      />
    </div>
  );
}

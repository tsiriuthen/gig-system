"use client";

import { useCallback, useEffect, useState } from "react";
import { useShell } from "@/features/session/session";
import { StationsScreen } from "@/features/stations/StationsScreen";
import { loadStations, runStationAction, stationError, type StationsData } from "@/features/stations/api";

const TIMECLOCK_URL = process.env.NEXT_PUBLIC_TIMECLOCK_URL ?? "http://localhost:3000";
/** Shown in the code dialog, without http:// so it is easy to read out and type. */
const SETUP_URL = `${TIMECLOCK_URL.replace(/^https?:\/\//, "")}/station/setup`;
/** Statuses change on their own (online → offline after 5 minutes), so look again every minute. */
const REFRESH_MS = 60_000;

export default function StationsPage() {
  const shell = useShell("stations");
  const [data, setData] = useState<StationsData>();
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await loadStations());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  // The shell is a new object every render: start loading once the user is known.
  const signedIn = !!shell;
  useEffect(() => {
    if (!signedIn) return;
    let stop = false;
    const tick = () => { if (!stop) load(); };
    tick();
    const t = setInterval(tick, REFRESH_MS);
    return () => { stop = true; clearInterval(t); };
  }, [signedIn, load]);

  if (!shell) return null;
  return (
    <div className="h-dvh">
      <StationsScreen
        {...shell.props}
        state={data ? "ready" : failed ? "error" : "loading"}
        now={data?.now ?? ""}
        siteInfos={data?.siteInfos ?? []}
        stations={data?.stations ?? []}
        setupUrl={SETUP_URL}
        onRetry={load}
        onAction={async (id, action) => {
          try {
            const done = await runStationAction(id, action);
            await load();
            return done;
          } catch (e) {
            throw new Error(stationError(e));
          }
        }}
      />
    </div>
  );
}

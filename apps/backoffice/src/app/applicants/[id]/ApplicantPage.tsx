"use client";

import { useEffect, useState } from "react";
import { ApplicantDetailScreen } from "@/features/applicants/ApplicantDetailScreen";
import { bangkokDate, loadApplicant, loadOptions, type FormOptions } from "@/features/applicants/api";
import type { Applicant } from "@/features/applicants/types";
import { useApplicantActions } from "@/features/applicants/useApplicantActions";
import { useShell } from "@/features/session/session";

const NO_OPTIONS: FormOptions = { positions: [], rates: [], managers: {} };

export function ApplicantPage({ id }: { id: string }) {
  const shell = useShell("applicants");
  const [applicant, setApplicant] = useState<Applicant | null>();
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [options, setOptions] = useState(NO_OPTIONS);
  const signedIn = !!shell;

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    loadApplicant(id).then(
      (ap) => { if (live) { setApplicant(ap); setFailed(false); } },
      () => { if (live) setFailed(true); },
    );
    loadOptions().then((o) => { if (live) setOptions(o); }, () => {});
    return () => { live = false; };
  }, [id, signedIn, reload]);

  const { busy, notice, run } = useApplicantActions(options.managers, setApplicant);

  if (!shell) return null;
  return (
    <div className="h-dvh">
      <ApplicantDetailScreen
        {...shell.props}
        today={bangkokDate(new Date())}
        // A manager opening one not sent to their site gets "not found" (applicants.md).
        state={applicant === undefined ? (failed ? "error" : "loading") : "ready"}
        applicant={applicant ?? undefined}
        busy={busy}
        notice={notice}
        {...options}
        onAction={(_, action) => { if (applicant) void run(applicant, action); }}
        onRetry={() => { setFailed(false); setReload((n) => n + 1); }}
      />
    </div>
  );
}

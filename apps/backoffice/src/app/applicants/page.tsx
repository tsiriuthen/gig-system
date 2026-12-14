"use client";

import { useCallback, useEffect, useState } from "react";
import { ApplicantsScreen, firstTab } from "@/features/applicants/ApplicantsScreen";
import { bangkokDate, loadApplicant, loadApplicants, loadOptions, type ApplicantPage, type ApplicantQuery, type FormOptions } from "@/features/applicants/api";
import type { Applicant } from "@/features/applicants/types";
import { useApplicantActions } from "@/features/applicants/useApplicantActions";
import { useShell } from "@/features/session/session";
import { PAGE_SIZES } from "@/features/shell/Pagination";

const NO_OPTIONS: FormOptions = { positions: [], rates: [], managers: {} };
const EMPTY: ApplicantPage = { rows: [], total: 0, page: 1, counts: { reviewing: 0, awaiting_approval: 0, hired: 0, rejected: 0, all: 0 } };

export default function ApplicantsPage() {
  const shell = useShell("applicants");
  if (!shell) return null;
  return <Applicants shell={shell} />;
}

function Applicants({ shell }: { shell: NonNullable<ReturnType<typeof useShell>> }) {
  const { role, siteId } = shell.props;
  const [query, setQuery] = useState<ApplicantQuery>({ tab: firstTab(role), q: "", preferred: "all", page: 1, pageSize: PAGE_SIZES[0] });
  // Typing waits a moment before asking the API.
  const [search, setSearch] = useState(query);
  const [data, setData] = useState<ApplicantPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [options, setOptions] = useState(NO_OPTIONS);
  const [openId, setOpenId] = useState<string>();
  const [open, setOpen] = useState<Applicant>();

  useEffect(() => {
    const t = setTimeout(() => setSearch(query), query.q === search.q ? 0 : 300);
    return () => clearTimeout(t);
  }, [query, search.q]);

  useEffect(() => {
    let live = true;
    loadApplicants(search, siteId).then(
      (page) => { if (live) { setData(page); setFailed(false); } },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, [search, siteId, reload]);

  useEffect(() => {
    loadOptions().then(setOptions, () => {});
  }, []);

  const openApplicant = useCallback((id: string | undefined) => {
    setOpenId(id);
    setOpen(undefined);
    if (id) loadApplicant(id).then((ap) => { if (ap) setOpen(ap); }, () => {});
  }, []);

  const { busy, notice, run } = useApplicantActions(options.managers, (updated) => {
    setOpen(updated);
    setReload((n) => n + 1);
  });

  const page = data ?? EMPTY;
  return (
    <div className="h-dvh">
      <ApplicantsScreen
        {...shell.props}
        today={bangkokDate(new Date())}
        state={failed && !data ? "error" : data ? "ready" : "loading"}
        rows={page.rows}
        total={page.total}
        counts={page.counts}
        query={{ ...query, page: data ? Math.min(query.page, page.page) : query.page }}
        onQueryChange={setQuery}
        open={open}
        openId={openId}
        onOpen={openApplicant}
        busy={busy}
        notice={notice}
        {...options}
        onAction={(id, action) => { if (open?.id === id) void run(open, action); }}
        onRetry={() => setReload((n) => n + 1)}
      />
    </div>
  );
}

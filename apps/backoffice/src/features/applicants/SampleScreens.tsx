"use client";

import { useMemo, useState } from "react";
import { PAGE_SIZES } from "../shell/Pagination";
import { ApplicantDetailScreen, type ApplicantDetailScreenProps } from "./ApplicantDetailScreen";
import { ApplicantsScreen, firstTab, type ApplicantsScreenProps } from "./ApplicantsScreen";
import { actionMessage, applicantBadge, applyAction, visibleTo, type ApplicantAction, type Notice } from "./actions";
import type { ApplicantQuery, ApplicantTab } from "./api";
import { useNotice } from "./Notice";
import type { Applicant } from "./types";

/**
 * The applicant screens over sample data, for Storybook: searching, paging and actions happen
 * in the browser the way the API does them, so every state can be clicked through.
 */

function matches(a: Applicant, q: string) {
  if (!q) return true;
  const hay = `${a.firstName} ${a.lastName} ${a.nickname ?? ""} ${a.phone} ${a.email} ${a.no}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

const isWaiting = (t: ApplicantTab) => t === "reviewing" || t === "awaiting_approval";

type ListProps = Omit<ApplicantsScreenProps, "rows" | "total" | "counts" | "query" | "open" | "openId" | "notice"> & {
  applicants: Applicant[];
  initialTab?: ApplicantTab;
  initialQuery?: string;
  initialPage?: number;
  initialOpenId?: string;
  /** e.g. an action the API turned down. */
  initialNotice?: Notice;
};

export function SampleApplicantsScreen({ applicants, initialTab, initialQuery = "", initialPage = 1, initialOpenId, initialNotice, onAction, ...props }: ListProps) {
  const { role, sites, siteId, userName, today, positions, managers } = props;
  const [list, setList] = useState(applicants);
  const [query, setQuery] = useState<ApplicantQuery>({
    tab: initialTab ?? firstTab(role), q: initialQuery, preferred: "all", page: initialPage, pageSize: PAGE_SIZES[0],
  });
  const [openId, setOpenId] = useState(initialOpenId);
  const [notice, setNotice] = useNotice(initialNotice);

  const visible = useMemo(() => {
    const mine = visibleTo(role, sites.map((s) => s.id), list);
    if (siteId === "all") return mine;
    return mine.filter((a) => (a.employment ? a.employment.siteId === siteId : a.preferredSites.includes(siteId)));
  }, [role, sites, list, siteId]);

  const found = visible.filter((a) => (query.preferred === "all" || a.preferredSites.includes(query.preferred)) && matches(a, query.q.trim()));
  const counts: Record<ApplicantTab, number> = { reviewing: 0, awaiting_approval: 0, hired: 0, rejected: 0, all: found.length };
  found.forEach((a) => { counts[a.status] += 1; });
  const rows = found
    .filter((a) => query.tab === "all" || a.status === query.tab)
    .sort((a, b) => (isWaiting(query.tab) ? a.since.localeCompare(b.since) : b.since.localeCompare(a.since)));
  const pages = Math.max(1, Math.ceil(rows.length / query.pageSize));
  const from = (Math.min(query.page, pages) - 1) * query.pageSize;

  const run = (id: string, action: ApplicantAction) => {
    const ap = list.find((a) => a.id === id);
    if (!ap) return;
    setList((l) => l.map((a) => (a.id === id ? applyAction(a, action, userName, today, sites, positions) : a)));
    setNotice({ text: actionMessage(action, ap, managers), tone: "success" });
    onAction?.(id, action);
  };

  return (
    <ApplicantsScreen
      {...props}
      badges={{ ...props.badges, applicants: applicantBadge(role, visibleTo(role, sites.map((s) => s.id), list)) }}
      rows={rows.slice(from, from + query.pageSize)}
      total={rows.length}
      counts={counts}
      query={query}
      onQueryChange={setQuery}
      // Closes by itself once the application leaves what this user may see.
      open={visible.find((a) => a.id === openId)}
      openId={openId}
      onOpen={setOpenId}
      notice={notice}
      onAction={run}
    />
  );
}

export function SampleApplicantDetailScreen({ applicant, initialNotice, onAction, ...props }: Omit<ApplicantDetailScreenProps, "notice"> & { initialNotice?: Notice }) {
  const { userName, today, sites, positions, managers } = props;
  const [ap, setAp] = useState(applicant);
  const [notice, setNotice] = useNotice(initialNotice);
  return (
    <ApplicantDetailScreen
      {...props}
      applicant={ap}
      notice={notice}
      onAction={(id, action) => {
        if (!ap) return;
        setAp(applyAction(ap, action, userName, today, sites, positions));
        setNotice({ text: actionMessage(action, ap, managers), tone: "success" });
        onAction?.(id, action);
      }}
    />
  );
}

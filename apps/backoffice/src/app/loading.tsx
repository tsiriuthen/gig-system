"use client";

import { usePathname } from "next/navigation";
import { useSignedInShell } from "@/features/session/session";
import { PageLoading, navItemFor } from "@/features/shell/PageLoading";

// Next.js shows this right after a menu click, until the next page is ready.
export default function Loading() {
  const shell = useSignedInShell();
  const item = navItemFor(usePathname());
  if (!shell || !item || !item.roles.includes(shell.props.role)) return <div className="h-dvh" aria-busy="true" />;
  return (
    <div className="h-dvh">
      <PageLoading {...shell.props} current={item.key} title={item.label} />
    </div>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useSignedInShell } from "@/features/session/session";
import { PageLoading, navItemFor } from "@/features/shell/PageLoading";

const blank = <div className="h-dvh" aria-busy="true" />;

/** The next page's menu and a skeleton while it loads. Which menu item comes from the address. */
function MenuSkeleton() {
  const shell = useSignedInShell();
  const item = navItemFor(usePathname());
  if (!shell || !item || !item.roles.includes(shell.props.role)) return blank;
  return (
    <div className="h-dvh">
      <PageLoading {...shell.props} current={item.key} title={item.label} />
    </div>
  );
}

// usePathname must sit inside Suspense, or routes like /employees/[code] cannot prerender.
export default function Loading() {
  return (
    <Suspense fallback={blank}>
      <MenuSkeleton />
    </Suspense>
  );
}

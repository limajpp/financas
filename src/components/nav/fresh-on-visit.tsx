"use client";

import { useRouter } from "next/navigation";
import { Fragment, type ReactNode } from "react";

/**
 * Builds the screen again on each new visit (task 63). Next keeps a left route alive, hidden
 * (cacheComponents uses <Activity>), and when its data arrives meanwhile, React may leave the
 * Suspense fallbacks next to the content. bfcacheId changes on a push or replace; it stays on
 * back/forward, refresh() and a change of search params only.
 */
export function FreshOnVisit({ children }: { children: ReactNode }) {
  const { bfcacheId } = useRouter();
  return <Fragment key={bfcacheId}>{children}</Fragment>;
}

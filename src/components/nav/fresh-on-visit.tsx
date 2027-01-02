"use client";

import { Fragment, type ReactNode, useLayoutEffect, useRef, useState } from "react";

/**
 * Builds the screen again each time it comes back (task 63). Next keeps a left route alive, hidden
 * (cacheComponents uses <Activity>), and when its data arrives meanwhile, React may leave the
 * Suspense fallbacks next to the content. Hiding runs the effect's cleanup and showing runs the
 * effect again: the new key discards the old tree before the browser paints. Not on the cleanup:
 * the new tree would also be built hidden. In dev, Strict Mode builds it once more as it mounts.
 */
export function FreshOnVisit({ children }: { children: ReactNode }) {
  const [visit, setVisit] = useState(0);
  const left = useRef(false);

  useLayoutEffect(() => {
    if (left.current) {
      left.current = false;
      setVisit((v) => v + 1);
    }
    return () => {
      left.current = true;
    };
  }, []);

  return <Fragment key={visit}>{children}</Fragment>;
}

"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { finishNavigation, isBusy, notePressed, startNavigation, subscribeFeedback } from "../lib/feedback";

const PRESSABLE = "button, a[href], [role='button'], summary, label.check-card";

function isInternalNavigation(anchor: HTMLAnchorElement, event: MouseEvent): boolean {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin || url.pathname.startsWith("/api/")) return false;
  return url.pathname !== window.location.pathname || url.search !== window.location.search;
}

/**
 * Thin top bar shown while a page navigation or a database write is running.
 * It also remembers which control was pressed so `apiSend` can mark it busy.
 */
export default function RouteProgress() {
  const pathname = usePathname();
  const busy = useSyncExternalStore(subscribeFeedback, isBusy, () => false);

  useEffect(() => { finishNavigation(); }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target : null;
      const control = target?.closest<HTMLElement>(PRESSABLE) ?? null;
      notePressed(control);
      const anchor = target?.closest("a[href]");
      if (anchor instanceof HTMLAnchorElement && isInternalNavigation(anchor, event)) startNavigation();
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return <div className={`route-progress${busy ? " active" : ""}`} aria-hidden="true"><span /></div>;
}

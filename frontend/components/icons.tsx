import type { ReactNode } from "react";

/**
 * Inline line icons adapted from Lucide (ISC licence, see public/ATTRIBUTION.md).
 * Inlined so pages make no icon-font or CDN request.
 */
function Svg({ children }: { children: ReactNode }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    width="18" height="18" aria-hidden="true" focusable="false">{children}</svg>;
}

export function SearchIcon() {
  return <Svg><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></Svg>;
}

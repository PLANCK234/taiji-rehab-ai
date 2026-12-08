"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Primary navigation; marks the current section for screen readers and styling. */
export default function ShellNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return <nav className="shell-nav" aria-label="主导航">
    {links.map(link => <Link key={link.href} href={link.href}
      aria-current={pathname === link.href ? "page" : undefined}>{link.label}</Link>)}
  </nav>;
}

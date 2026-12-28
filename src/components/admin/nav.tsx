"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export type AdminLink = { url: string; label: string; count?: number };
export function AdminNav({ groups }: { groups: { label: string; links: AdminLink[] }[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const current = (url: string) => (url === "/admin" ? path === url : path === url || path.startsWith(`${url}/`));
  return (
    <>
      <button type="button" className="btn btn-line btn-sm w-full lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close menu" : "Menu"}</button>
      <nav aria-label="Admin" className={`${open ? "grid" : "hidden"} gap-6 pt-5 lg:gap-3 lg:grid lg:pt-0`}>
        {groups.map((g) => <div key={g.label}><p className="mb-1 text-xs text-white/70 max-lg:text-muted">{g.label}</p><ul>{g.links.map((l) => (
          <li key={l.url}><Link href={l.url} prefetch={false} onClick={() => setOpen(false)} aria-current={current(l.url) ? "page" : undefined} className="flex min-h-10 lg:min-h-8 items-center justify-between gap-3 border-l-2 border-transparent pl-3 text-sm aria-[current]:border-champagne aria-[current]:font-medium hover:underline">{l.label}{!!l.count && <span className="min-w-6 bg-champagne px-1.5 text-center text-xs text-ink">{l.count}</span>}</Link></li>))}</ul></div>)}
      </nav>
    </>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Activity, ChartColumn, CircleHelp, FileText, House, Images, LayoutTemplate, Mail, MessageSquare, Package, Search, Settings, Shirt, Star, Tag, Truck, UserCog, Users, Warehouse, type LucideIcon } from "lucide-react";

export type AdminLink = { url: string; label: string; count?: number };
const icons: Record<string, LucideIcon> = {
  "/admin": House, "/admin/orders": Package, "/admin/delivery": Truck, "/admin/inbox": MessageSquare, "/admin/reviews": Star, "/admin/products": Shirt, "/admin/inventory": Warehouse,
  "/admin/content/discounts": Tag, "/admin/customers": Users, "/admin/photos": LayoutTemplate, "/admin/content": Images, "/admin/pages": FileText, "/admin/newsletter": Mail, "/admin/reports": ChartColumn, "/admin/settings": Settings,
  "/admin/staff": UserCog, "/admin/activity": Activity, "/admin/help": CircleHelp,
};

export function AdminNav({ groups }: { groups: { label: string; links: AdminLink[] }[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // The longest match wins, so a page inside a section never lights up two links.
  const current = groups.flatMap((g) => g.links).filter((l) => path === l.url || (l.url !== "/admin" && path.startsWith(`${l.url}/`))).sort((a, b) => b.url.length - a.url.length)[0]?.url;
  return (
    <>
      <button type="button" className="btn btn-line btn-sm w-full lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close menu" : "Menu"}</button>
      <nav aria-label="Admin" className={`${open ? "grid sm:grid-cols-2" : "hidden"} gap-6 pt-5 lg:grid lg:grid-cols-1 lg:gap-3 lg:pt-0`}>
        {groups.map((g) => <div key={g.label}>{g.label && <p className="mb-1 text-xs text-white/70 max-lg:text-muted">{g.label}</p>}<ul>{g.links.map((l) => { const Icon = icons[l.url]; return (
          <li key={l.url}><Link href={l.url} prefetch={false} onClick={() => setOpen(false)} aria-current={current === l.url ? "page" : undefined} className="side-link flex min-h-11 items-center gap-3 px-3 text-sm lg:min-h-8">{Icon && <Icon size={16} strokeWidth={1.6} aria-hidden="true" />}<span className="flex-1">{l.label}</span>{!!l.count && <span className="min-w-6 bg-champagne px-1.5 text-center text-xs text-ink">{l.count}<span className="sr-only"> waiting</span></span>}</Link></li>); })}</ul></div>)}
      </nav>
    </>
  );
}

export function FindAnything() {
  return <form action="/admin/search" role="search" className="relative mb-4 max-lg:mb-3"><Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 opacity-70" /><input name="q" type="search" required aria-label="Find an order, piece or customer" placeholder="Find anything" className="min-h-11 w-full border border-line bg-white pr-3 pl-9 text-base text-ink placeholder:text-muted lg:min-h-10 lg:border-white/25 lg:bg-white/10 lg:text-sm lg:text-white lg:placeholder:text-white/70" /></form>;
}

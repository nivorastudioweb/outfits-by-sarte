"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { addToBag, setQuantity, setWishlist } from "@/actions/shop";
import type { Bag } from "@/lib/bag";

type Toast = { id: number; text: string; bad?: boolean };
type Store = {
  bag: Bag; ready: boolean; signedIn: boolean; staff: boolean; saved: Set<string>; busy: boolean;
  bagOpen: boolean; setBagOpen: (open: boolean) => void;
  add: (variantId: string, quantity: number, open?: boolean) => Promise<boolean>;
  change: (variantId: string, quantity: number) => Promise<void>;
  save: (productId: string, name: string) => Promise<void>;
  toast: (text: string, bad?: boolean) => void; refresh: () => Promise<void>;
};
const Context = createContext<Store | null>(null);
export function useStore(): Store {
  const value = useContext(Context);
  if (!value) throw new Error("useStore must be used inside StoreProvider");
  return value;
}

const OFFLINE = "That did not reach the store. Check your connection and try again.";

export function StoreProvider({ children }: { children: ReactNode }) {
  const [bag, setBag] = useState<Bag>({ lines: [], count: 0, subtotal: 0 });
  const [person, setPerson] = useState({ ready: false, signedIn: false, staff: false });
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  // Counts changes made here, so a page-load reply that started before one cannot undo it on screen.
  const changes = useRef(0);
  const router = useRouter();
  const path = usePathname();

  const toast = useCallback((text: string, bad = false) => {
    const id = next.current++;
    setToasts((list) => [...list.slice(-2), { id, text, bad }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), bad ? 7000 : 4000);
  }, []);

  const refresh = useCallback(async () => {
    const before = changes.current;
    try {
      const data = await (await fetch("/api/me", { cache: "no-store" })).json();
      if (changes.current === before) { setBag(data.bag); setSaved(new Set(data.saved)); }
      setPerson({ ready: true, signedIn: data.signedIn, staff: data.staff });
    } catch { setPerson((p) => ({ ...p, ready: true })); }
  }, []);

  useEffect(() => {
    // Load on arrival and again on each page, so signing in or paying is reflected at once.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh(); setBagOpen(false);
  }, [path, refresh]);

  const add = useCallback(async (variantId: string, quantity: number, open = true) => {
    setBusy(true); changes.current++;
    try {
      const result = await addToBag(variantId, quantity);
      setBag(result.bag);
      if (result.error) toast(result.error, true);
      const inside = result.bag.lines.some((l) => l.variant_id === variantId);
      if (inside && open) setBagOpen(true);
      return inside;
    } catch { toast(OFFLINE, true); return false; } finally { setBusy(false); }
  }, [toast]);

  const change = useCallback(async (variantId: string, quantity: number) => {
    setBusy(true); changes.current++;
    try { const result = await setQuantity(variantId, quantity); setBag(result.bag); if (result.error) toast(result.error, true); }
    catch { toast(OFFLINE, true); } finally { setBusy(false); }
  }, [toast]);

  const save = useCallback(async (productId: string, name: string) => {
    changes.current++;
    try {
      const result = await setWishlist(productId, !saved.has(productId));
      if ("signIn" in result) { router.push(`/login?next=${encodeURIComponent(path)}&why=wishlist`); return; }
      setSaved((s) => { const copy = new Set(s); if (result.saved) copy.add(productId); else copy.delete(productId); return copy; });
      toast(result.saved ? `${name} is in your wishlist.` : `${name} was removed from your wishlist.`);
    } catch { toast(OFFLINE, true); }
  }, [path, router, saved, toast]);

  const value = useMemo(() => ({ bag, ...person, saved, busy, bagOpen, setBagOpen, add, change, save, toast, refresh }), [bag, person, saved, busy, bagOpen, add, change, save, toast, refresh]);
  return (
    <Context.Provider value={value}>
      {children}
      <div className="ui pointer-events-none fixed inset-x-0 bottom-24 md:bottom-5 z-50 grid justify-items-center gap-2 px-4" role="status" aria-live="polite">
        {toasts.map((t) => <p key={t.id} className={`animate-[rise_0.25s_var(--ease-out)] px-5 py-3 text-sm text-white ${t.bad ? "bg-red" : "bg-ink"}`}>{t.text}</p>)}
      </div>
    </Context.Provider>
  );
}

"use client";
import { useState, useSyncExternalStore } from "react";

const boxes = (form: string) => [...document.querySelectorAll<HTMLInputElement>(`input[type=checkbox][form="${form}"][name=id]`)];
const watch = (changed: () => void) => { document.addEventListener("change", changed); return () => document.removeEventListener("change", changed); };

/** Ticks every order on the page for the bulk form, and says how many are chosen. */
export function PickAll({ form }: { form: string }) {
  const [on, all] = useSyncExternalStore(watch, () => { const list = boxes(form); return `${list.filter((b) => b.checked).length}/${list.length}`; }, () => "0/0").split("/").map(Number);
  return (
    <label className="check min-h-11 items-center! text-sm"><input type="checkbox" className="mt-0!" checked={all > 0 && on === all} ref={(el) => { if (el) el.indeterminate = on > 0 && on < all; }} onChange={(e) => { for (const b of boxes(form)) b.checked = e.target.checked; }} />
      <span aria-live="polite">{on ? `${on} chosen` : "Choose all"}</span></label>
  );
}

/** Opens the chosen orders as pages to print. */
export function PrintChosen({ form, kind, label }: { form: string; kind: string; label: string }) {
  const [empty, setEmpty] = useState(false);
  return <><button type="button" className="btn btn-line btn-sm" onClick={() => {
    const ids = [...document.querySelectorAll<HTMLInputElement>(`input[form="${form}"][name=id]:checked`)].map((b) => b.value);
    setEmpty(!ids.length);
    if (ids.length) window.open(`/admin/print?kind=${kind}&ids=${ids.join(",")}`, "_blank", "noopener");
  }}>{label}</button>{empty && <span role="alert" className="error">Tick the orders first.</span>}</>;
}

export function PrintButton() { return <button type="button" className="btn" onClick={() => window.print()}>Print</button>; }

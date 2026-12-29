"use client";
import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { FormState } from "@/lib/schemas";
import { Dialog } from "../dialog";

export type AdminAction = (state: FormState, form: FormData) => Promise<FormState>;

/** Submits without clearing what was typed, points at the fields that need work, and asks first when `confirm` is set. */
export function ActionForm({ action, button, pending = "Saving…", confirm, className = "", buttonClass = "btn", hidden = {}, children, extra, id }: {
  action: AdminAction; button: string; pending?: string; confirm?: string; className?: string; buttonClass?: string; hidden?: Record<string, string>; children?: ReactNode; extra?: ReactNode; id?: string;
}) {
  const [state, run, busy] = useActionState(action, {} as FormState);
  const form = useRef<HTMLFormElement>(null);
  const [asking, setAsking] = useState(false);
  const send = () => { const data = new FormData(form.current!); startTransition(() => run(data)); };
  useEffect(() => {
    const controls = [...(form.current?.elements ?? [])] as HTMLInputElement[];
    for (const c of controls) if (c.name) { if (state.errors?.[c.name]) c.setAttribute("aria-invalid", "true"); else c.removeAttribute("aria-invalid"); }
    controls.find((c) => state.errors?.[c.name])?.focus();
  }, [state]);
  return (
    <form ref={form} id={id} noValidate className={className} onSubmit={(e) => {
      e.preventDefault();
      if (confirm) setAsking(true); else send();
    }}>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <div role="status" className="empty:hidden">
        {state.message && <p className={state.ok ? "enter border-l-2 border-ok pl-3 text-sm" : "error border-l-2 border-red pl-3"}>{state.message}</p>}
        {state.errors && <ul className="error mt-1 border-l-2 border-red pl-3">{[...new Set(Object.values(state.errors))].map((m) => <li key={m}>{m}</li>)}</ul>}
      </div>
      <div className="flex flex-wrap items-center gap-3"><button className={buttonClass} disabled={busy} data-busy={busy || undefined}>{busy ? pending : button}</button>{extra}</div>
      {confirm && <Dialog open={asking} onClose={() => setAsking(false)} label={confirm} className="sheet sheet-ask"><div className="grid gap-7 p-7 md:p-9"><p className="text-lg">{confirm}</p><div className="flex flex-wrap gap-3"><button type="button" className="btn" onClick={() => { setAsking(false); send(); }}>Yes, {button[0].toLowerCase() + button.slice(1)}</button><button type="button" className="btn btn-line" onClick={() => setAsking(false)}>Go back</button></div></div></Dialog>}
    </form>
  );
}

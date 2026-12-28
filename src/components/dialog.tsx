"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** A native dialog: the browser handles focus trapping, Escape and returning focus. */
export function Dialog({ open, onClose, label, className, children }: { open: boolean; onClose: () => void; label: string; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) { dialog.showModal(); document.body.style.overflow = "hidden"; }
    if (!open && dialog.open) dialog.close();
    return () => { document.body.style.overflow = ""; };
  }, [open]);
  return (
    <dialog ref={ref} aria-label={label} className={`ui ${className}`} onClose={() => { document.body.style.overflow = ""; onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {children}
    </dialog>
  );
}
export function CloseButton({ onClick, label = "Close" }: { onClick: () => void; label?: string }) {
  return <button type="button" className="icon-btn" onClick={onClick} aria-label={label}><X size={22} strokeWidth={1.5} /></button>;
}

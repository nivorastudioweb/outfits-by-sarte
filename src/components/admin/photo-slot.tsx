"use client";
import Image from "next/image";
import { useState } from "react";
import { savePhoto } from "@/actions/admin";
import { CloseButton, Dialog } from "../dialog";
import { Field } from "../forms";
import { ActionForm } from "./form";
import { upload } from "./image";

export type SlotPhoto = {
  /** Which photograph this is, for example `home-visit` or `banner:<id>`. */
  id: string; url: string; alt: string; name: string; where: string; shape: "tall" | "wide" | "square";
  /** Set when the photograph can go back to what it was. */
  back?: { url: string; label: string };
  describe: boolean; note?: string;
  /** The blueprint is dark behind this one. */
  dark?: boolean;
};
const shapes = { tall: "A tall photograph fits best here.", wide: "A wide photograph fits best here.", square: "A photograph that is about as tall as it is wide fits best here." };

/** One photograph on the blueprint. Pressing it opens the place to change it. */
export function PhotoSlot({ photo: p, n, className }: { photo: SlotPhoto; n: number; className: string }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState("");
  const [note, setNote] = useState("");
  // Once the page shows the chosen photograph, it is no longer a change waiting to be saved.
  const fresh = !!chosen && chosen !== p.url;
  const frame = "relative block overflow-hidden bg-paper";
  return (
    <div className="min-w-0">
      <button type="button" onClick={() => { setChosen(""); setNote(""); setOpen(true); }} aria-label={`Photo ${n}, ${p.name}. ${p.url ? "Replace it" : "Add one"}`} className={`photo-slot group ${frame} w-full ${className}`}>
        {p.url ? <Image src={p.url} alt="" fill sizes="(max-width: 760px) 90vw, 34rem" className="object-cover object-[50%_32%]" /> : <span className="absolute inset-0 grid place-items-center p-3 text-center text-sm text-muted">No photo yet</span>}
        <span className="photo-number">{n}</span>
        <span aria-hidden="true" className="photo-change">{p.url ? "Replace" : "Add"}</span>
      </button>
      <p className={`mt-1.5 text-xs leading-snug ${p.dark ? "text-white" : "text-muted"}`}><span className={`font-medium ${p.dark ? "" : "text-ink"}`}>{n}</span> {p.name}</p>
      {open && <Dialog open onClose={() => setOpen(false)} label={`Photo ${n}, ${p.name}`} className="sheet sheet-photo">
        <div className="grid gap-6 p-5 md:p-8">
          <div className="flex items-start justify-between gap-4"><div><h2 className="text-2xl">Photo {n}: {p.name}</h2><p className="mt-2 text-sm">{p.where}</p>{p.note && <p className="mt-3 border-l-2 border-champagne pl-3 text-sm">{p.note}</p>}</div><CloseButton onClick={() => setOpen(false)} /></div>
          <div className="grid grid-cols-2 gap-4">
            <figure><span className={`${frame} h-52 md:h-60`}>{p.url && <Image src={p.url} alt="" fill sizes="20rem" className="object-contain" />}</span><figcaption className="mt-2 text-sm">On the website now</figcaption></figure>
            <figure><span className={`${frame} h-52 md:h-60 ${fresh ? "" : "border border-dashed border-line bg-white"}`}>{fresh && <Image src={chosen} alt="" fill sizes="20rem" className="object-contain" />}</span><figcaption className="mt-2 text-sm">{fresh ? "Will take its place" : "Your new photo will show here"}</figcaption></figure>
          </div>
          <div><label className="btn btn-line photo-pick">{fresh ? "Choose a different photo" : "Choose a new photo"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={async (e) => {
            const file = e.target.files?.[0]; if (!file) return;
            e.target.value = "";
            setNote("Uploading…");
            try { setChosen(await upload(file)); setNote("Ready. Press “Put it on the website” to use it."); } catch (error) { setNote((error as Error).message); }
          }} /></label><p className="hint mt-2" role="status">{note || shapes[p.shape]}</p></div>
          <ActionForm action={savePhoto} hidden={{ photo: p.id, url: fresh ? chosen : p.url }} button={fresh || !p.describe ? "Put it on the website" : "Save the description"} className="grid gap-5">
            {/* A new photograph needs its own words, so the old description is not carried over. */}
            {p.describe && <Field key={fresh ? chosen : p.url} label="Describe the photo (optional)" name="alt" maxLength={200} defaultValue={fresh ? "" : p.alt} hint="A few plain words, for example: navy kurta with gold embroidery. It is read aloud to people who cannot see the photo." />}
          </ActionForm>
          {p.back && !fresh && <div className="flex flex-wrap items-center gap-4 border-t border-line pt-5"><span className="relative block h-20 w-16 flex-none bg-paper"><Image src={p.back.url} alt="" fill sizes="4rem" className="object-cover" /></span><ActionForm action={async (state, form) => { const done = await savePhoto(state, form); setChosen(""); if (done.ok) setNote(done.message ?? ""); return done.ok ? {} : done; }} hidden={{ photo: p.id, back: "1" }} button={p.back.label} buttonClass="btn btn-line btn-sm" className="grid gap-3" /></div>}
        </div>
      </Dialog>}
    </div>
  );
}

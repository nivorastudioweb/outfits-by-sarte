"use client";
import Image from "next/image";
import { useId, useState } from "react";

const LIMIT = 4 * 1024 * 1024;
/** Phones take photographs far larger than a screen can show. Those are made smaller here, before they are sent. */
async function shrink(file: File): Promise<File> {
  if (file.size <= LIMIT) return file;
  try {
    const picture = await createImageBitmap(file), scale = Math.min(1, 2400 / picture.width, 3000 / picture.height);
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88));
    return small ? new File([small], file.name, { type: "image/jpeg" }) : file;
  } catch { return file; }
}
export async function upload(original: File): Promise<string> {
  const file = await shrink(original);
  if (file.size > LIMIT) throw new Error(`${file.name} is larger than 4 MB. Export a smaller copy and try again.`);
  const body = new FormData();
  body.set("file", file);
  const response = await fetch("/api/admin/upload", { method: "POST", body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "The upload did not finish. Check your connection and try again.");
  return data.url;
}

export function ImageField({ name, label, value, hint }: { name: string; label: string; value: string; hint?: string }) {
  const id = useId();
  const [url, setUrl] = useState(value);
  const [state, setState] = useState("");
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input type="hidden" name={name} value={url} />
      <div className="flex items-start gap-4">
        <span className="relative block h-32 w-26 flex-none bg-paper">{url && <Image src={url} alt="" fill sizes="7rem" className="object-cover" />}</span>
        <div className="grid justify-items-start gap-2">
          <input id={id} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="max-w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:border file:border-solid file:border-line file:bg-white file:px-4" onChange={async (e) => {
            const file = e.target.files?.[0]; if (!file) return;
            setState("Uploading…");
            try { setUrl(await upload(file)); setState("Uploaded. Save to keep it."); } catch (error) { setState((error as Error).message); }
            e.target.value = "";
          }} />
          {url && <button type="button" className="link min-h-11 text-sm" onClick={() => { setUrl(""); setState("Removed. Save to keep the change."); }}>Remove photograph</button>}
          <p className="hint" role="status">{state || hint || "JPG, PNG, WebP or AVIF."}</p>
        </div>
      </div>
    </div>
  );
}

import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { allows, getViewer } from "@/lib/auth";
import { env } from "@/lib/env";
import { withinLimit } from "@/lib/rate-limit";
import { supabaseStorage } from "@/lib/supabase";

const LIMIT = 4 * 1024 * 1024;
const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Checks the real file, not its name, then stores a clean WebP copy. Re-encoding drops location data and anything hidden in the file. */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return fail(403, "This request came from another site.");
  const viewer = await getViewer();
  if (!viewer || !allows(viewer.role, "manager")) return fail(403, "Your role does not allow uploads.");
  if (Number(request.headers.get("content-length") ?? 0) > LIMIT + 20_000) return fail(413, "The file is larger than 4 MB.");
  if (!(await withinLimit("upload", 200, 3600))) return fail(429, "Too many uploads in the last hour. Try again later.");

  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || file.size === 0) return fail(400, "Choose a photograph to upload.");
  if (file.size > LIMIT) return fail(413, "The file is larger than 4 MB.");

  let image: Buffer;
  try {
    const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000, failOn: "error" });
    const { format } = await source.metadata();
    if (!format || !["jpeg", "png", "webp", "heif", "avif"].includes(format)) return fail(415, "Use a JPG, PNG, WebP or AVIF photograph.");
    image = await source.rotate().resize({ width: 2400, height: 3000, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
  } catch { return fail(415, "That file could not be read as a photograph."); }

  // Stored with the person's own session, so the storage policies check the role again.
  const name = `${randomUUID()}.webp`;
  const { error } = await (await supabaseStorage()).from("media").upload(name, image, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) { console.error("Upload failed", error); return fail(502, "The photograph could not be stored. Try again."); }
  return Response.json({ url: `${env.supabaseUrl}/storage/v1/object/public/media/${name}` });
}

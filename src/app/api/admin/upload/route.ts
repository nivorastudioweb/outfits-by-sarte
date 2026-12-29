import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { allows, getViewer } from "@/lib/auth";
import { withinLimit } from "@/lib/rate-limit";
import { storePhotograph } from "@/lib/storage";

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

  try { return Response.json({ url: await storePhotograph(`${randomUUID()}.webp`, image) }); }
  catch (error) { console.error("Upload failed", error instanceof Error ? error.message : ""); return fail(502, "The photograph could not be stored. Try again."); }
}

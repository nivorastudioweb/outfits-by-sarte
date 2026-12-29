import "server-only";
import { AwsClient } from "aws4fetch";
import { env } from "./env";

/** The public bucket for photographs. Anyone can read it. Only this server holds the key that writes to it. */
export const mediaUrl = (name: string) => `${env.storage.endpoint}/media/${name}`;
export const isMediaUrl = (url: string) => url.startsWith(`${env.storage.endpoint}/media/`) && /\/media\/[\w-]+\.webp$/.test(url);

export async function storePhotograph(name: string, image: Buffer): Promise<string> {
  const { keyId, secret, region } = env.storage;
  const client = new AwsClient({ accessKeyId: keyId, secretAccessKey: secret, region, service: "s3", retries: 2 });
  const reply = await client.fetch(mediaUrl(name), { method: "PUT", body: new Uint8Array(image), headers: { "content-type": "image/webp", "cache-control": "public, max-age=31536000, immutable" } });
  if (!reply.ok) throw new Error(`Storage answered ${reply.status}`);
  return mediaUrl(name);
}

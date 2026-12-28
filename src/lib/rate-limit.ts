import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { clientIp } from "./client";
import { service } from "./db";

/** True when this visitor may continue. Counted in Postgres, so it holds across server instances. */
export async function withinLimit(action: string, limit: number, seconds: number, subject?: string): Promise<boolean> {
  // Counted by address unless a subject is given. A subject is stored only as a hash.
  const who = subject ? createHash("sha256").update(subject.toLowerCase()).digest("hex") : clientIp(await headers()) ?? "unknown";
  const [row] = await service()`select private.rate_limit(${`${action}:${who}`}, ${limit}, ${seconds}) as ok`;
  return row.ok;
}
export const SLOW_DOWN = "Too many attempts. Wait a few minutes, then try again.";

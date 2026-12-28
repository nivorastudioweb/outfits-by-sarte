import "server-only";
import { headers } from "next/headers";
import { service } from "./db";

/** True when this visitor may continue. Counted in Postgres, so it holds across server instances. */
export async function withinLimit(action: string, limit: number, seconds: number): Promise<boolean> {
  const list = await headers();
  const ip = list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const [row] = await service()`select private.rate_limit(${`${action}:${ip}`}, ${limit}, ${seconds}) as ok`;
  return row.ok;
}
export const SLOW_DOWN = "Too many attempts. Wait a few minutes, then try again.";

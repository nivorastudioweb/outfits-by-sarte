/** Who is calling. Shared by the pages and the proxy. */
type HeaderList = { get(name: string): string | null };

/** The host must set x-real-ip itself, or a visitor could choose this value. Vercel does. */
export const clientIp = (list: HeaderList) => list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

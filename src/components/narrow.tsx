import Link from "next/link";

/** Shown only on the practice store, where no email can be sent. The live store never uses this address. */
export function PracticeNote() {
  const auth = process.env.NEON_AUTH_BASE_URL ?? "";
  if (!auth.startsWith("http://127.0.0.1:")) return null;
  return <p className="mb-8 border border-champagne bg-white p-4 text-sm">This is your practice store, so no emails are sent. When it asks for a code, <Link className="link" href={new URL("/mailbox", auth).href} target="_blank">open the practice mailbox</Link>.</p>;
}
/** The site's own headline pattern: a small label, then a line with an italic turn. */
export function Heading({ eyebrow, title, em }: { eyebrow?: string; title: string; em?: string }) {
  return <>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1 className="text-3xl">{title}{em && <> <em>{em}</em></>}</h1></>;
}
export function Narrow({ title, em, eyebrow, intro, children }: { title: string; em?: string; eyebrow?: string; intro?: string; children: React.ReactNode }) {
  return <div className="wrap py-16 md:py-24"><div className="mx-auto max-w-md"><Heading eyebrow={eyebrow} title={title} em={em} />{intro && <p className="mt-5 text-muted">{intro}</p>}<div className="mt-10">{children}</div></div></div>;
}

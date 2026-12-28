/** The site's own headline pattern: a small label, then a line with an italic turn. */
export function Heading({ eyebrow, title, em }: { eyebrow?: string; title: string; em?: string }) {
  return <>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1 className="text-3xl">{title}{em && <> <em>{em}</em></>}</h1></>;
}
export function Narrow({ title, em, eyebrow, intro, children }: { title: string; em?: string; eyebrow?: string; intro?: string; children: React.ReactNode }) {
  return <div className="wrap py-16 md:py-24"><div className="mx-auto max-w-md"><Heading eyebrow={eyebrow} title={title} em={em} />{intro && <p className="mt-5 text-muted">{intro}</p>}<div className="mt-10">{children}</div></div></div>;
}

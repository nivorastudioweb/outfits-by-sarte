export function Narrow({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return <div className="wrap pt-14"><div className="mx-auto max-w-md"><h1 className="text-3xl">{title}</h1>{intro && <p className="mt-4">{intro}</p>}<div className="mt-9">{children}</div></div></div>;
}

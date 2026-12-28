/** Shop pages use utility classes; `ui` gives them a clean base without touching the editorial pages. */
export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <div className="ui inner-page shop-page">{children}</div>;
}

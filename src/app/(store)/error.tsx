"use client";
export default function StoreError({ reset }: { error: Error; reset: () => void }) {
  return <section className="not-found"><p className="eyebrow">Something went wrong</p><h1>This page<br /><em>did not load.</em></h1><button type="button" className="button button-wine" onClick={reset}>Try again</button></section>;
}

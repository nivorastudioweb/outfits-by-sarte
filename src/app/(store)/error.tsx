"use client";
export default function StoreError({ reset }: { error: Error; reset: () => void }) { return <div className="wrap pt-24"><h1 className="text-3xl">This page did not load</h1><p className="mt-5 max-w-md">Something failed on our side. Try again, or call the boutique if it keeps happening.</p><button type="button" className="btn mt-8" onClick={reset}>Try again</button></div>; }

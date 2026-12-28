"use client";
export default function AdminError({ reset }: { error: Error; reset: () => void }) { return <div role="alert"><h1 className="text-2xl">This page did not load</h1><p className="mt-3 mb-6">Nothing was changed. Try again.</p><button type="button" className="btn" onClick={reset}>Try again</button></div>; }

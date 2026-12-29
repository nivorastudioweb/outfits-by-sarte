/** Cells that a spreadsheet would run as a formula are made harmless. The first character tells Excel the text is UTF-8. */
export function toCsv(rows: unknown[][]): string {
  const cell = (value: unknown) => { const v = String(value ?? ""); return `"${(/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`; };
  return `\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}`;
}
export const csv = (rows: unknown[][], name: string) => new Response(toCsv(rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" } });

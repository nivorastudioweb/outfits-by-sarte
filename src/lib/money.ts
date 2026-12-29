const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

export function formatPaise(paise: number): string {
  return (paise % 100 === 0 ? inr : inrPaise).format(paise / 100);
}

/** "4,999.50" -> 499950. Null when it is not a valid amount. */
export function parseRupees(input: string): number | null {
  const clean = input.replace(/[₹,\s]/g, "");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(clean)) return null;
  const [rupees, paise = ""] = clean.split(".");
  return Number(rupees) * 100 + Number(paise.padEnd(2, "0"));
}

export type TaxSettings = { rate_bps: number; inclusive: boolean };
export type ShippingMethod = {
  id: string; name: string; description: string; fee_paise: number; free_over_paise: number | null;
  min_days: number | null; max_days: number | null; is_pickup: boolean;
};

/** Mirrors private.place_order. The database has the last word: a mismatch stops the order. */
export function orderTotals(subtotal: number, method: Pick<ShippingMethod, "fee_paise" | "free_over_paise"> | null, tax: TaxSettings, discount = 0) {
  const goods = subtotal - discount;
  const shipping = !method ? 0 : method.free_over_paise !== null && subtotal >= method.free_over_paise ? 0 : method.fee_paise;
  const taxAmount = tax.rate_bps <= 0 ? 0
    : tax.inclusive ? Math.round((goods * tax.rate_bps) / (10000 + tax.rate_bps))
    : Math.round((goods * tax.rate_bps) / 10000);
  return { subtotal, discount, shipping, tax: taxAmount, total: goods + shipping + (tax.inclusive ? 0 : taxAmount) };
}

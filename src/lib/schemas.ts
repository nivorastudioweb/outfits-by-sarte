import { z } from "zod";

const text = (max: number, min = 0) => z.string().trim().min(min).max(max);
export const email = z.string().trim().toLowerCase().max(200).pipe(z.email("Enter a valid email address."));
export const password = z.string().min(10, "Use at least 10 characters.").max(72, "Use 72 characters or fewer.");
export const code = z.string().transform((v) => v.replace(/\s/g, "")).pipe(z.string().regex(/^[0-9]{6}$/, "Enter the 6-digit code from the email."));
export const phone = z.string().transform((v) => v.replace(/[\s()-]/g, "")).pipe(z.string().regex(/^\+?[0-9]{10,15}$/, "Enter a phone number with 10 to 15 digits."));
export const addressSchema = z.object({
  full_name: z.string().trim().min(2, "Enter the full name.").max(120),
  phone,
  line1: z.string().trim().min(3, "Enter the house number and street.").max(200),
  line2: text(200).default(""),
  city: z.string().trim().min(2, "Enter the town or city.").max(100),
  state: z.string().trim().min(2, "Choose the state.").max(100),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a 6-digit PIN code."),
});
export const checkoutSchema = z.object({
  key: z.uuid(), email, phone,
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  method: z.uuid("Choose how you would like to receive your order."),
  payment: z.enum(["online", "cod"]),
  note: text(500).default(""),
  code: text(24).default(""),
  expected_total: z.number().int().positive(),
  address: addressSchema.nullable(),
});
export type CheckoutInput = z.input<typeof checkoutSchema>;

/** `step` is the next form to show for the address in `values.email`: confirm it, or set a password with a code. */
export type FormState = { ok?: boolean; step?: "confirm" | "reset"; message?: string; errors?: Record<string, string>; values?: Record<string, string> };

/** First message for each field, ready to show under its input. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join(".")] ??= issue.message;
  return out;
}
export function formValues(form: FormData, omit: string[] = ["password", "code"]): Record<string, string> {
  return Object.fromEntries([...form].filter(([k, v]) => typeof v === "string" && !k.startsWith("$") && !omit.includes(k))) as Record<string, string>;
}

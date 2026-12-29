import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

export const env = {
  get databaseUrl() { return required("DATABASE_URL"); },
  get storage() {
    return { endpoint: required("STORAGE_ENDPOINT").replace(/\/$/, ""), region: required("STORAGE_REGION"), keyId: required("STORAGE_KEY_ID"), secret: required("STORAGE_SECRET") };
  },
  get siteUrl() { return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""); },
  get razorpay() {
    const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: keySecret, RAZORPAY_WEBHOOK_SECRET: webhookSecret } = process.env;
    return keyId && keySecret && webhookSecret ? { keyId, keySecret, webhookSecret } : null;
  },
  get email() {
    const { RESEND_API_KEY: key, EMAIL_FROM: from } = process.env;
    return key && from ? { key, from } : null;
  },
};

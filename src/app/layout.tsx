import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Marcellus } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";

const display = Marcellus({ weight: "400", subsets: ["latin"], variable: "--font-marcellus", display: "swap" });
const body = Hanken_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-hanken", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "Outfits by SARTÉ | Fashion boutique in Srinagar", template: "%s | Outfits by SARTÉ" },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The security policy carries a fresh nonce per request, so every page renders on request. Data stays cached.
  await connection();
  return <html lang="en-IN" className={`${display.variable} ${body.variable}`} suppressHydrationWarning><body>{children}</body></html>;
}

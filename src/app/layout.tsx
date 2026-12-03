import type { Metadata, Viewport } from "next";
import "./globals.css";
import Providers from "@/components/Providers";

export const metadata: Metadata = {
  title: "Duga — prediction markets & bet rooms with friends (Solana devnet)",
  description:
    "Mobile-first, bilingual (Bahasa Indonesia / English) prediction markets and friend bet rooms on the Solana pm-AMM. Devnet demo: one-tap burner wallet, no install.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0b12" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#0b0b12] text-white antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

"use client";
import "@/lib/polyfills";
import type { ReactNode } from "react";
import { LangProvider } from "@/lib/i18n";
import { WalletProvider } from "@/lib/wallet";
import Header from "./Header";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <LangProvider>
      <WalletProvider>
        <Header />
        <main className="mx-auto w-full max-w-xl px-4 pb-24 pt-4">{children}</main>
      </WalletProvider>
    </LangProvider>
  );
}

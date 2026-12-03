"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { explorerAccount } from "@/lib/config";
import { shortKey } from "@/lib/format";

export default function Header() {
  const { t, lang, setLang } = useI18n();
  const w = useWallet();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const tab = (href: string, label: string) => {
    const active = href === "/" ? path === "/" || path.startsWith("/market") : path.startsWith(href);
    return (
      <Link
        href={href}
        className={`rounded-full px-3 py-1.5 text-sm font-semibold ${active ? "bg-white text-black" : "text-white/70"}`}
      >
        {label}
      </Link>
    );
  };
  const statusLabel =
    w.status === "ready" ? t("walletReady") : w.status === "funding" ? t("walletFunding") : w.status === "error" ? t("walletError") : t("walletLoading");
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0b0b12]/90 backdrop-blur">
      <div className="bg-amber-400 px-3 py-1 text-center text-[11px] font-semibold text-black" data-testid="devnet-banner">
        {t("devnetBanner")}
      </div>
      <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="text-xl font-black tracking-tight">
          Duga<span className="text-emerald-400">.</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLang(lang === "id" ? "en" : "id")}
            className="rounded-full border border-white/20 px-2.5 py-1 text-xs font-bold"
            aria-label="language"
            data-testid="lang-toggle"
          >
            {lang === "id" ? "ID · en" : "EN · id"}
          </button>
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold"
            data-testid="wallet-chip"
          >
            <span className={`h-2 w-2 rounded-full ${w.status === "ready" ? "bg-emerald-400" : w.status === "error" ? "bg-red-400" : "bg-amber-400 animate-pulse"}`} />
            {w.balances ? `${w.balances.usdc.toFixed(0)} mUSDC` : statusLabel}
          </button>
        </div>
      </div>
      {open && (
        <div className="mx-auto max-w-xl px-4 pb-3 text-xs" data-testid="wallet-panel">
          <div className="rounded-2xl bg-white/5 p-3">
            <div className="flex justify-between">
              <span className="text-white/60">{t("wallet")} (burner · devnet)</span>
              <span>{statusLabel}</span>
            </div>
            {w.publicKey && (
              <a className="mt-1 block font-mono text-emerald-300 underline" href={explorerAccount(w.publicKey.toBase58())} target="_blank" rel="noreferrer">
                {shortKey(w.publicKey.toBase58())}
              </a>
            )}
            {w.balances && (
              <div className="mt-1 text-white/80">
                {w.balances.usdc.toFixed(2)} mUSDC · {w.balances.sol.toFixed(4)} SOL (devnet)
              </div>
            )}
            {w.error && <div className="mt-1 text-red-300">{w.error}</div>}
            <div className="mt-2 flex flex-wrap gap-2">
              <button onClick={() => w.topUp()} className="rounded-full bg-emerald-500 px-3 py-1 font-semibold text-black">
                {t("refill")}
              </button>
              <button
                onClick={() => {
                  const k = w.exportKey();
                  if (k) navigator.clipboard?.writeText(k);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="rounded-full border border-white/20 px-3 py-1"
              >
                {copied ? t("copied") : t("copyKey")}
              </button>
              <button onClick={() => w.reset()} className="rounded-full border border-white/20 px-3 py-1">
                {t("newWallet")}
              </button>
            </div>
          </div>
        </div>
      )}
      <nav className="mx-auto flex max-w-xl gap-1 px-4 pb-2">
        {tab("/", t("markets"))}
        {tab("/rooms", t("rooms"))}
        {tab("/how", t("how"))}
      </nav>
    </header>
  );
}

"use client";
import Link from "next/link";
import { PublicKey } from "@solana/web3.js";
import { useState } from "react";
import type { MarketAccount } from "@pm-amm/sdk";
import type { SeedCopy } from "@/data/seed";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { marketState } from "@/lib/pm-amm-helpers";
import { decodeName, errMsg, pct, timeLeft } from "@/lib/format";
import { swapExact } from "@/lib/trade";
import TxNote, { type TxState } from "./TxNote";

const CAT: Record<string, string> = { crypto: "🪙", sports: "⚽", local: "🏘️", tech: "💻" };

export default function MarketCard({
  pda,
  copy,
  m,
  now,
  pos,
  onTraded,
}: {
  pda: string;
  copy: SeedCopy;
  m: MarketAccount | null;
  now: number;
  pos?: { yes: number; no: number };
  onTraded: () => void;
}) {
  const { t, lang } = useI18n();
  const w = useWallet();
  const [tx, setTx] = useState<TxState>({ kind: "idle" });
  const st = m ? marketState(m, now) : null;
  const title = copy.title[lang] || (m ? decodeName(m.name as unknown as number[]) : "");
  const canTrade = !!st && !st.resolved && !st.expired && w.status === "ready" && !!w.client;

  async function quickBuy(side: "yes" | "no") {
    if (!w.client) return;
    setTx({ kind: "sending" });
    try {
      const sig = await swapExact(w.client, new PublicKey(pda), side === "yes" ? "usdcToYes" : "usdcToNo", 5_000_000);
      setTx({ kind: "ok", sig });
      onTraded();
      w.refresh();
    } catch (e) {
      setTx({ kind: "err", msg: errMsg(e) });
    }
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-4" data-testid="market-card">
      <Link href={`/market/${pda}`} className="block">
        <div className="flex items-start justify-between gap-3">
          <div className="text-[15px] font-semibold leading-snug">
            <span className="mr-1">{CAT[copy.category]}</span>
            {title}
          </div>
          <div className="shrink-0 text-right">
            <div className="text-2xl font-black text-emerald-400" data-testid="market-price">
              {st ? pct(st.price) : "…"}
            </div>
            <div className="text-[10px] uppercase text-white/50">{t("chance")}</div>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-red-400/40">
          <div className="h-full bg-emerald-400" style={{ width: `${(st?.price ?? 0.5) * 100}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-white/50">
          <span>
            {st?.resolved
              ? `${t("resolvedAs")}: ${st.winner === "yes" ? t("yes") : t("no")}`
              : st && !st.expired
                ? `${t("endsIn")} ${timeLeft(st.secondsLeft, lang)}`
                : st
                  ? t("ended")
                  : t("loading")}
          </span>
          {pos && (pos.yes > 0 || pos.no > 0) && (
            <span className="text-emerald-300">
              {t("yourPosition")}: {pos.yes > 0 ? `${(pos.yes / 1e6).toFixed(2)} ${t("yes")}` : ""}{" "}
              {pos.no > 0 ? `${(pos.no / 1e6).toFixed(2)} ${t("no")}` : ""}
            </span>
          )}
        </div>
      </Link>
      {canTrade && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            disabled={tx.kind === "sending"}
            onClick={() => quickBuy("yes")}
            className="rounded-2xl bg-emerald-500 py-2.5 text-sm font-bold text-black"
            data-testid="quick-yes"
          >
            {t("yes")} · 5 mUSDC
          </button>
          <button
            disabled={tx.kind === "sending"}
            onClick={() => quickBuy("no")}
            className="rounded-2xl bg-red-400 py-2.5 text-sm font-bold text-black"
            data-testid="quick-no"
          >
            {t("no")} · 5 mUSDC
          </button>
        </div>
      )}
      <TxNote s={tx} />
    </div>
  );
}

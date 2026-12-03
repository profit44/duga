"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import type { SwapDirection } from "@pm-amm/sdk";
import { MARKET_COPY } from "@/data/seed";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { fetchPositions, readClient } from "@/lib/chain";
import { useNow, usePoll } from "@/lib/hooks";
import { marketState, quoteSwap } from "@/lib/pm-amm-helpers";
import { decodeName, errMsg, pct, timeLeft, usdc } from "@/lib/format";
import { explorerAccount } from "@/lib/config";
import { swapExact } from "@/lib/trade";
import TxNote, { type TxState } from "./TxNote";

export default function MarketDetail({ pda }: { pda: string }) {
  const { t, lang } = useI18n();
  const w = useWallet();
  const now = useNow();
  const market = useMemo(() => {
    try {
      return new PublicKey(pda);
    } catch {
      return null;
    }
  }, [pda]);
  const mq = usePoll(market ? () => readClient(w.connection).fetchMarket(market) : null, 15000);
  const owner = w.publicKey?.toBase58();
  const pq = usePoll(
    market && w.client && w.publicKey ? () => fetchPositions(w.client!, w.publicKey!, [market]).then((r) => r[0]) : null,
    20000,
    [owner],
  );
  const [side, setSide] = useState<"yes" | "no">("yes");
  const [mode, setMode] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("5");
  const [tx, setTx] = useState<TxState>({ kind: "idle" });

  if (!market) return <p>Invalid market</p>;
  const m = mq.data;
  const st = m ? marketState(m, now) : null;
  const onchainName = m ? decodeName(m.name as unknown as number[]) : "";
  const seed = MARKET_COPY[onchainName];
  const title = seed?.title[lang] ?? onchainName;
  const pos = pq.data ?? { yes: 0, no: 0 };
  const dir: SwapDirection = mode === "buy" ? (side === "yes" ? "usdcToYes" : "usdcToNo") : side === "yes" ? "yesToUsdc" : "noToUsdc";
  const raw = Math.floor(Number(amount || 0) * 1e6);
  let quote: { out: number; fee: number } | null = null;
  try {
    if (m && st && !st.expired && !st.resolved && raw > 0) quote = quoteSwap(m, dir, raw, now);
  } catch {
    quote = null;
  }
  const held = side === "yes" ? pos.yes : pos.no;
  const canTrade = !!st && !st.expired && !st.resolved && w.status === "ready" && raw > 0 && (mode === "buy" || raw <= held);
  const winning = st?.winner === "yes" ? pos.yes : st?.winner === "no" ? pos.no : 0;

  const refreshAll = () => {
    mq.reload();
    pq.reload();
    w.refresh();
  };

  async function trade() {
    if (!w.client || !market) return;
    setTx({ kind: "sending" });
    try {
      const sig = await swapExact(w.client, market, dir, raw);
      setTx({ kind: "ok", sig });
      refreshAll();
    } catch (e) {
      setTx({ kind: "err", msg: errMsg(e) });
    }
  }
  async function claim() {
    if (!w.client || !market) return;
    setTx({ kind: "sending" });
    try {
      const sig = await w.client.send.claimWinnings(market);
      setTx({ kind: "ok", sig });
      refreshAll();
    } catch (e) {
      setTx({ kind: "err", msg: errMsg(e) });
    }
  }

  return (
    <div>
      <Link href="/" className="text-xs text-white/50">
        ← {t("back")}
      </Link>
      <h1 className="mt-2 text-xl font-black leading-snug" data-testid="market-title">
        {title || t("loading")}
      </h1>
      {mq.error && <p className="text-xs text-red-300">RPC: {mq.error}</p>}
      <div className="mt-4 rounded-3xl bg-white/[0.05] p-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-4xl font-black text-emerald-400" data-testid="detail-price">
              {st ? pct(st.price) : "…"}
            </div>
            <div className="text-xs text-white/50">
              {t("yes")} {t("chance")}
            </div>
          </div>
          <div className="text-right text-xs text-white/60">
            {st?.resolved
              ? `${t("resolvedAs")}: ${st.winner === "yes" ? t("yes") : t("no")}`
              : st && !st.expired
                ? `${t("endsIn")} ${timeLeft(st.secondsLeft, lang)}`
                : st
                  ? t("ended")
                  : ""}
          </div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-red-400/40">
          <div className="h-full bg-emerald-400 transition-all" style={{ width: `${(st?.price ?? 0.5) * 100}%` }} />
        </div>
      </div>

      {st && !st.resolved && !st.expired && (
        <div className="mt-4 rounded-3xl border border-white/10 p-4" data-testid="trade-panel">
          <div className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-white/5 p-1 text-sm font-bold">
            {(["buy", "sell"] as const).map((x) => (
              <button key={x} onClick={() => setMode(x)} className={`rounded-full py-1.5 ${mode === x ? "bg-white text-black" : ""}`}>
                {x === "buy" ? (lang === "id" ? "Beli" : "Buy") : t("sell")}
              </button>
            ))}
          </div>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => setSide("yes")}
              className={`rounded-2xl py-3 font-bold ${side === "yes" ? "bg-emerald-500 text-black" : "bg-emerald-500/15 text-emerald-300"}`}
            >
              {t("yes")} {st ? pct(st.price) : ""}
            </button>
            <button
              onClick={() => setSide("no")}
              className={`rounded-2xl py-3 font-bold ${side === "no" ? "bg-red-400 text-black" : "bg-red-400/15 text-red-300"}`}
            >
              {t("no")} {st ? pct(1 - st.price) : ""}
            </button>
          </div>
          <label className="text-xs text-white/60">
            {mode === "buy" ? t("amount") : `${t("shares")} ${side === "yes" ? t("yes") : t("no")} (max ${(held / 1e6).toFixed(2)})`}
          </label>
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            className="mt-1 w-full rounded-2xl bg-white/10 px-4 py-3 text-lg font-bold outline-none"
            data-testid="amount-input"
          />
          <div className="mt-2 flex gap-2">
            {(mode === "buy" ? ["1", "5", "10", "25"] : ["25%", "50%", "100%"]).map((p) => (
              <button
                key={p}
                onClick={() =>
                  setAmount(mode === "buy" ? p : ((held / 1e6) * (parseInt(p) / 100)).toFixed(6).replace(/\.?0+$/, ""))
                }
                className="rounded-full bg-white/10 px-3 py-1 text-xs"
              >
                {p}
              </button>
            ))}
          </div>
          <div className="mt-3 text-xs text-white/60" data-testid="quote">
            {quote
              ? `${t("youGet")} ${usdc(quote.out)} ${mode === "buy" ? t("shares") : "mUSDC"} · ${t("fee")} ${usdc(quote.fee)} mUSDC`
              : "—"}
          </div>
          <button
            disabled={!canTrade || tx.kind === "sending"}
            onClick={trade}
            className={`mt-3 w-full rounded-2xl py-3.5 text-base font-black text-black ${side === "yes" ? "bg-emerald-400" : "bg-red-400"}`}
            data-testid="trade-btn"
          >
            {tx.kind === "sending" ? t("sending") : t("confirm")}
          </button>
          <TxNote s={tx} />
        </div>
      )}

      <div className="mt-4 rounded-3xl bg-white/[0.03] p-4 text-sm" data-testid="position">
        <div className="text-xs text-white/50">{t("yourPosition")}</div>
        <div className="mt-1">
          {(pos.yes / 1e6).toFixed(2)} {t("yes")} · {(pos.no / 1e6).toFixed(2)} {t("no")}
        </div>
        {st?.resolved && (
          <button
            disabled={winning <= 0 || tx.kind === "sending"}
            onClick={claim}
            className="mt-3 w-full rounded-2xl bg-emerald-400 py-3 font-bold text-black"
            data-testid="claim-btn"
          >
            {winning > 0 ? `${t("claim")} (${usdc(winning)} mUSDC)` : t("nothingToClaim")}
          </button>
        )}
        {st?.resolved && <TxNote s={tx} />}
      </div>

      {seed && (
        <div className="mt-4 rounded-3xl bg-white/[0.03] p-4 text-xs text-white/70">
          <div className="mb-1 font-semibold text-white/50">{lang === "id" ? "Aturan penetapan hasil" : "Resolution rule"}</div>
          {seed.resolution[lang]}
        </div>
      )}
      <div className="mt-4 text-[11px] text-white/40">
        On-chain:{" "}
        <a className="underline" href={explorerAccount(pda)} target="_blank" rel="noreferrer">
          market {pda.slice(0, 6)}…
        </a>
        {m && (
          <>
            {" · "}
            <a className="underline" href={`https://pm-amm-devnet.vercel.app/market/${m.marketId.toString()}`} target="_blank" rel="noreferrer">
              pm-AMM #{m.marketId.toString()}
            </a>
          </>
        )}
      </div>
    </div>
  );
}

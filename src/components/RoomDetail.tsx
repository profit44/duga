"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { readClient } from "@/lib/chain";
import { useNow, usePoll } from "@/lib/hooks";
import { roomPhase, roomTitle, voidOpen as canVoid } from "@/lib/rooms";
import { errMsg, pct, shortKey, timeLeft, usdc } from "@/lib/format";
import { explorerAccount } from "@/lib/config";
import { ROOM_COPY } from "@/data/seed";
import { decodeName } from "@/lib/format";
import { PHASE_KEY } from "./RoomsPage";
import TxNote, { type TxState } from "./TxNote";

export default function RoomDetail({ pda }: { pda: string }) {
  const { t, lang } = useI18n();
  const w = useWallet();
  const now = useNow();
  const vault = useMemo(() => {
    try {
      return new PublicKey(pda);
    } catch {
      return null;
    }
  }, [pda]);
  const vq = usePoll(vault ? () => readClient(w.connection).fetchBetVault(vault) : null, 10000);
  const v = vq.data;
  const marketPk = v && v.launched ? (v.market as PublicKey) : null;
  const mq = usePoll(
    marketPk ? () => readClient(w.connection).fetchMarket(marketPk) : null,
    15000,
    [marketPk?.toBase58()],
  );
  const owner = w.publicKey?.toBase58();
  const posq = usePoll(
    vault && w.publicKey ? () => readClient(w.connection).fetchBetPosition(vault, w.publicKey!) : null,
    15000,
    [owner],
  );
  const [stake, setStake] = useState("5");
  const [tx, setTx] = useState<TxState>({ kind: "idle" });
  const [copied, setCopied] = useState(false);

  if (!vault) return <p>Invalid room</p>;
  if (!v) return <p className="text-sm text-white/60">{vq.error ? `RPC: ${vq.error}` : t("loading")}</p>;

  const ph = roomPhase(v, now);
  const y = v.yesTotal.toNumber();
  const n = v.noTotal.toNumber();
  const total = y + n;
  const me = w.publicKey?.toBase58();
  const isHost = !!me && (v.authority.toBase58() === me || v.resolver.toBase58() === me);
  const isResolver = !!me && v.resolver.toBase58() === me;
  const pos = posq.data;
  const myY = pos ? pos.yesAmount.toNumber() : 0;
  const myN = pos ? pos.noAmount.toNumber() : 0;
  const marketResolved = !!mq.data?.resolved;
  const voidOpen = (ph === "resolve" || ph === "late") && canVoid(v, now, marketResolved);
  const title = ROOM_COPY[decodeName(v.name as unknown as number[])]?.title[lang] ?? roomTitle(v);
  const url = typeof window !== "undefined" ? window.location.href : "";
  const shareText =
    lang === "id" ? `Ayo taruhan di Duga (devnet, uang uji coba): "${title}" ${url}` : `Bet with me on Duga (devnet, test money): "${title}" ${url}`;

  const run = async (fn: () => Promise<string | { signature: string }>) => {
    setTx({ kind: "sending" });
    try {
      const r = await fn();
      setTx({ kind: "ok", sig: typeof r === "string" ? r : r.signature });
      vq.reload();
      mq.reload();
      posq.reload();
      w.refresh();
    } catch (e) {
      setTx({ kind: "err", msg: errMsg(e) });
    }
  };
  const c = w.client;
  /** Launch costs ~0.03-0.041 SOL in our tests; burners hold ~0.02, so ask the devnet sponsor first. */
  const launchWithSponsor = async () => {
    if ((w.balances?.sol ?? 0) < 0.045 && me) {
      const r = await fetch("/api/sponsor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ vault: pda, wallet: me }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(`sponsor: ${j.error ?? r.status}`);
      if (j.signature) await w.connection.confirmTransaction(j.signature, "confirmed");
    }
    const res = await c!.send.launchBetVault(vault);
    return res.signature;
  };
  const ready = w.status === "ready" && !!c && tx.kind !== "sending";
  const allowed = v.allowlistLen === 0 || (!!me && v.allowlist.slice(0, v.allowlistLen).some((k) => k.toBase58() === me));

  let myPayout = 0;
  if (ph === "settled") {
    const winTotal = v.winningSide === 1 ? y : n;
    const mine = v.winningSide === 1 ? myY : myN;
    myPayout = winTotal > 0 ? Math.floor((v.payoutPool.toNumber() * mine) / winTotal) : 0;
  }
  const hasStake = myY + myN > 0;

  return (
    <div>
      <Link href="/rooms" className="text-xs text-white/50">
        ← {t("back")}
      </Link>
      <div className="mt-2 flex items-start justify-between gap-2">
        <h1 className="text-xl font-black leading-snug" data-testid="room-title">🎲 {title}</h1>
        <span className="mt-1 shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px]" data-testid="room-phase">
          {t(PHASE_KEY[ph])}
        </span>
      </div>
      {isHost && <p className="mt-1 text-xs text-emerald-300">★ {t("youAreHost")}</p>}

      <div className="mt-4 rounded-3xl bg-white/[0.05] p-4">
        <div className="flex justify-between text-xs text-white/60">
          <span>
            {t("pot")}: <b className="text-white" data-testid="room-pot">{usdc(total)} mUSDC</b> · {v.commitCount} {t("bettors")}
          </span>
          <span>
            {ph === "commit" && `⏱ ${timeLeft(v.commitEndTs.toNumber() - now, lang)}`}
            {ph === "live" && `⏱ ${timeLeft(v.marketEndTs.toNumber() - now, lang)}`}
          </span>
        </div>
        <div className="mt-3 flex h-8 overflow-hidden rounded-xl text-xs font-bold text-black">
          <div className="flex items-center justify-center bg-emerald-400" style={{ width: `${total ? (y / total) * 100 : 50}%` }}>
            {t("yes")} {usdc(y)}
          </div>
          <div className="flex items-center justify-center bg-red-400" style={{ width: `${total ? (n / total) * 100 : 50}%` }}>
            {t("no")} {usdc(n)}
          </div>
        </div>
        <div className="mt-2 text-[11px] text-white/50">
          {t("odds")}: {total ? `${t("yes")} ${pct(y / total)}` : "—"} · min {usdc(v.minTotal.toNumber())} mUSDC
        </div>
      </div>

      {ph === "commit" && (
        <div className="mt-4 rounded-3xl border border-white/10 p-4" data-testid="stake-panel">
          {!allowed && <p className="mb-2 text-xs text-red-300">Allowlist only.</p>}
          <label className="text-xs text-white/60">{t("amount")}</label>
          <div className="mt-1 flex gap-2">
            <input
              inputMode="decimal"
              value={stake}
              onChange={(e) => setStake(e.target.value.replace(/[^0-9.]/g, ""))}
              className="w-24 rounded-2xl bg-white/10 px-3 py-2 text-lg font-bold outline-none"
              data-testid="stake-input"
            />
            {["1", "5", "10", "25"].map((p) => (
              <button key={p} onClick={() => setStake(p)} className="rounded-full bg-white/10 px-3 text-xs">
                {p}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              disabled={!ready || !allowed || !(Number(stake) >= 1)}
              onClick={() => run(() => c!.send.betCommit(vault, "yes", Number(stake)))}
              className="rounded-2xl bg-emerald-400 py-3 font-black text-black"
              data-testid="stake-yes"
            >
              {t("stake")} {t("yes")}
            </button>
            <button
              disabled={!ready || !allowed || !(Number(stake) >= 1)}
              onClick={() => run(() => c!.send.betCommit(vault, "no", Number(stake)))}
              className="rounded-2xl bg-red-400 py-3 font-black text-black"
              data-testid="stake-no"
            >
              {t("stake")} {t("no")}
            </button>
          </div>
          <p className="mt-2 text-[10px] text-white/40">min 1 mUSDC</p>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2" data-testid="room-actions">
        {ph === "waitLaunch" && isHost && (
          <button disabled={!ready} onClick={() => run(launchWithSponsor)} className="rounded-2xl bg-white py-3 font-black text-black" data-testid="launch-btn">
            {t("launch")}
          </button>
        )}
        {ph === "late" && <p className="text-xs text-amber-300" data-testid="late-note">{t("lateNote")}</p>}
        {ph === "live" && marketPk && (
          <Link href={`/market/${marketPk.toBase58()}`} className="rounded-2xl bg-white/10 py-3 text-center font-bold" data-testid="trade-launched">
            {t("tradeLaunched")} →
          </Link>
        )}
        {ph === "resolve" && isResolver && !marketResolved && (
          <div className="grid grid-cols-2 gap-2">
            <button disabled={!ready} onClick={() => run(() => c!.send.resolveBetVault(vault, "yes"))} className="rounded-2xl bg-emerald-400 py-3 font-black text-black" data-testid="resolve-yes">
              {t("resolveYes")}
            </button>
            <button disabled={!ready} onClick={() => run(() => c!.send.resolveBetVault(vault, "no"))} className="rounded-2xl bg-red-400 py-3 font-black text-black" data-testid="resolve-no">
              {t("resolveNo")}
            </button>
          </div>
        )}
        {ph === "resolve" && marketResolved && (
          <button disabled={!ready} onClick={() => run(() => c!.send.settleBetVault(vault))} className="rounded-2xl bg-white py-3 font-black text-black" data-testid="settle-btn">
            {t("settle")}
          </button>
        )}
        {voidOpen && (
          <button disabled={!ready} onClick={() => run(() => c!.send.voidBetVault(vault))} className="rounded-2xl border border-white/30 py-3 font-bold" data-testid="void-btn">
            {t("voidRoom")}
          </button>
        )}
        {((ph === "settled" && myPayout > 0) || (ph === "void" && hasStake)) && (
          <button disabled={!ready} onClick={() => run(() => c!.send.claimBet(vault))} className="rounded-2xl bg-emerald-400 py-3 font-black text-black" data-testid="claim-bet">
            {t("claimBet")}
            {ph === "settled" ? ` (≈ ${usdc(myPayout)} mUSDC)` : ""}
          </button>
        )}
        {(ph === "refund" || ph === "late") && hasStake && (
          <button disabled={!ready} onClick={() => run(() => c!.send.refundBet(vault))} className="rounded-2xl bg-white py-3 font-black text-black" data-testid="refund-btn">
            {t("refund")}
          </button>
        )}
        <TxNote s={tx} />
      </div>

      <div className="mt-4 rounded-3xl bg-white/[0.03] p-4 text-sm">
        <div className="text-xs text-white/50">{t("yourStake")}</div>
        <div className="mt-1" data-testid="my-stake">
          {usdc(myY)} {t("yes")} · {usdc(myN)} {t("no")}
        </div>
        {ph === "settled" && (
          <div className="mt-1 text-xs text-white/60">
            {t("resolvedAs")}: {v.winningSide === 1 ? t("yes") : t("no")} · {t("pot")} {usdc(v.payoutPool.toNumber())} mUSDC
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-2xl bg-[#25D366] py-3 text-center text-sm font-bold text-black"
        >
          {t("share")}
        </a>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="rounded-2xl bg-white/10 py-3 text-sm font-bold"
        >
          {copied ? t("copied") : t("copyLink")}
        </button>
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-white/50">{t("winnerTakesPot")} {t("hostResolves")}</p>
      <div className="mt-2 text-[11px] text-white/40">
        Host{" "}
        <a className="underline" href={explorerAccount(v.authority.toBase58())} target="_blank" rel="noreferrer">
          {shortKey(v.authority.toBase58())}
        </a>{" "}
        ·{" "}
        <a className="underline" href={explorerAccount(pda)} target="_blank" rel="noreferrer">
          bet vault {shortKey(pda)}
        </a>
      </div>
    </div>
  );
}

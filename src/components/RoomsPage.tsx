"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n, type Key } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { readClient } from "@/lib/chain";
import { useNow, usePoll } from "@/lib/hooks";
import { addMyRoom, fetchDugaRooms, roomPhase, roomTitle, type Phase } from "@/lib/rooms";
import { ROOM_PREFIX } from "@/lib/config";
import { errMsg, pct, timeLeft, usdc } from "@/lib/format";
import { ROOM_COPY } from "@/data/seed";
import { decodeName } from "@/lib/format";
import TxNote, { type TxState } from "./TxNote";

export const PHASE_KEY: Record<Phase, Key> = {
  commit: "phaseCommit",
  waitLaunch: "phaseWaitLaunch",
  refund: "phaseRefund",
  late: "phaseLate",
  live: "phaseLive",
  resolve: "phaseResolve",
  settled: "phaseSettled",
  void: "phaseVoid",
};

const COMMIT_OPTS = [
  { s: 120, id: "2 menit", en: "2 min" },
  { s: 600, id: "10 menit", en: "10 min" },
  { s: 3600, id: "1 jam", en: "1 hour" },
  { s: 86400, id: "1 hari", en: "1 day" },
];
const MARKET_OPTS = [
  { s: 1800, id: "30 menit", en: "30 min" },
  { s: 3600, id: "1 jam", en: "1 hour" },
  { s: 86400, id: "1 hari", en: "1 day" },
  { s: 604800, id: "1 minggu", en: "1 week" },
];

export default function RoomsPage() {
  const { t, lang } = useI18n();
  const w = useWallet();
  const router = useRouter();
  const now = useNow();
  const rooms = usePoll(() => fetchDugaRooms(readClient(w.connection)), 30000);
  const [q, setQ] = useState("");
  const [commit, setCommit] = useState(600);
  const [mkt, setMkt] = useState(3600);
  const [minPot, setMinPot] = useState("10");
  const [tx, setTx] = useState<TxState>({ kind: "idle" });
  const bytes = new TextEncoder().encode(ROOM_PREFIX + q.trim()).length;
  const valid = q.trim().length >= 5 && bytes <= 64 && Number(minPot) >= 2;

  async function create() {
    if (!w.client) return;
    if ((w.balances?.sol ?? 0) < 0.006) {
      setTx({ kind: "err", msg: t("needSol") });
      return;
    }
    setTx({ kind: "sending" });
    try {
      const r = await w.client.send.createBetVault({
        name: ROOM_PREFIX + q.trim(),
        commitDurationSecs: commit,
        marketDurationSecs: mkt,
        minTotal: Number(minPot),
        voidGraceSecs: 3600,
      });
      addMyRoom(r.betVaultPda);
      setTx({ kind: "ok", sig: r.signature });
      w.refresh();
      router.push(`/room/${r.betVaultPda}`);
    } catch (e) {
      const m = errMsg(e);
      setTx({ kind: "err", msg: /insufficient|0x1\b|lamports/i.test(m) ? `${t("needSol")} (${m})` : m });
    }
  }

  const seededTitle = (name: number[]) => ROOM_COPY[decodeName(name)]?.title[lang];

  return (
    <div>
      <h1 className="text-2xl font-black">{t("rooms")}</h1>
      <p className="mt-1 text-xs text-white/60">{t("winnerTakesPot")}</p>

      <div className="mt-4 rounded-3xl border border-white/10 p-4" data-testid="create-room">
        <div className="text-sm font-bold">{t("createRoom")}</div>
        <label className="mt-3 block text-xs text-white/60">{t("roomQuestion")}</label>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("roomQuestionPh")}
          className="mt-1 w-full rounded-2xl bg-white/10 px-4 py-3 text-sm outline-none"
          data-testid="room-question"
        />
        <div className="mt-1 text-right text-[10px] text-white/40">{bytes}/64</div>
        <label className="mt-2 block text-xs text-white/60">{t("commitWindow")}</label>
        <div className="mt-1 flex flex-wrap gap-2">
          {COMMIT_OPTS.map((o) => (
            <button key={o.s} onClick={() => setCommit(o.s)} className={`rounded-full px-3 py-1 text-xs ${commit === o.s ? "bg-white text-black" : "bg-white/10"}`}>
              {o[lang]}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-xs text-white/60">{t("marketWindow")}</label>
        <div className="mt-1 flex flex-wrap gap-2">
          {MARKET_OPTS.map((o) => (
            <button key={o.s} onClick={() => setMkt(o.s)} className={`rounded-full px-3 py-1 text-xs ${mkt === o.s ? "bg-white text-black" : "bg-white/10"}`}>
              {o[lang]}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-xs text-white/60">{t("minPot")}</label>
        <input
          inputMode="decimal"
          value={minPot}
          onChange={(e) => setMinPot(e.target.value.replace(/[^0-9.]/g, ""))}
          className="mt-1 w-28 rounded-2xl bg-white/10 px-4 py-2 text-sm outline-none"
        />
        <button
          disabled={!valid || w.status !== "ready" || tx.kind === "sending"}
          onClick={create}
          className="mt-4 w-full rounded-2xl bg-emerald-400 py-3 font-black text-black"
          data-testid="create-room-btn"
        >
          {tx.kind === "sending" ? t("creating") : t("createRoom")}
        </button>
        <TxNote s={tx} />
      </div>

      <h2 className="mt-6 mb-2 text-sm font-bold text-white/70">{t("openRooms")}</h2>
      {rooms.loading && <p className="text-xs text-white/50">{t("loading")}</p>}
      {rooms.error && <p className="text-xs text-red-300">RPC: {rooms.error}</p>}
      {rooms.data && rooms.data.length === 0 && <p className="text-xs text-white/50">{t("noRooms")}</p>}
      <div className="flex flex-col gap-3">
        {rooms.data?.map(({ publicKey, account: v }) => {
          const ph = roomPhase(v, now);
          const y = v.yesTotal.toNumber();
          const n = v.noTotal.toNumber();
          const total = y + n;
          const left = ph === "commit" ? v.commitEndTs.toNumber() - now : ph === "live" ? v.marketEndTs.toNumber() - now : 0;
          return (
            <Link key={publicKey.toBase58()} href={`/room/${publicKey.toBase58()}`} className="rounded-3xl bg-white/[0.04] p-4" data-testid="room-card">
              <div className="flex justify-between gap-2">
                <div className="text-[15px] font-semibold">🎲 {seededTitle(v.name as unknown as number[]) ?? roomTitle(v)}</div>
                <span className="h-fit shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px]">{t(PHASE_KEY[ph])}</span>
              </div>
              <div className="mt-2 flex justify-between text-xs text-white/60">
                <span>
                  {t("pot")} {usdc(total)} mUSDC · {v.commitCount} {t("bettors")}
                </span>
                <span>
                  {total > 0 ? `${t("yes")} ${pct(y / total)}` : "—"}
                  {left > 0 ? ` · ${timeLeft(left, lang)}` : ""}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

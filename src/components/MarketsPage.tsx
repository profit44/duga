"use client";
import { useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { fetchPositions, fetchSeededMarkets, readClient } from "@/lib/chain";
import { useNow, usePoll } from "@/lib/hooks";
import MarketCard from "./MarketCard";

const CATS = ["all", "crypto", "sports", "local", "tech"] as const;
const CAT_LABEL: Record<string, { id: string; en: string }> = {
  all: { id: "Semua", en: "All" },
  crypto: { id: "Kripto", en: "Crypto" },
  sports: { id: "Olahraga", en: "Sports" },
  local: { id: "Lokal", en: "Local" },
  tech: { id: "Teknologi", en: "Tech" },
};

export default function MarketsPage() {
  const { t, lang } = useI18n();
  const w = useWallet();
  const now = useNow();
  const [cat, setCat] = useState<(typeof CATS)[number]>("all");
  const markets = usePoll(() => fetchSeededMarkets(readClient(w.connection)), 20000);
  const pdas = useMemo(() => (markets.data ?? []).map((m) => m.pda), [markets.data]);
  const key = pdas.map((p) => p.toBase58()).join(",");
  const owner = w.publicKey?.toBase58();
  const positions = usePoll(
    w.publicKey && w.client && pdas.length ? () => fetchPositions(w.client!, w.publicKey!, pdas) : null,
    30000,
    [owner, key],
  );
  const reload = () => {
    markets.reload();
    positions.reload();
  };

  return (
    <div>
      <h1 className="mb-1 text-2xl font-black leading-tight">{t("tagline")}</h1>
      <p className="mb-4 text-xs text-white/50">{t("volumeNote")} · pm-AMM (Paradigm 2024)</p>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {CATS.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${cat === c ? "bg-emerald-400 text-black" : "bg-white/10"}`}
          >
            {CAT_LABEL[c][lang]}
          </button>
        ))}
      </div>
      {markets.error && <p className="mb-3 text-xs text-red-300">RPC: {markets.error}</p>}
      {markets.loading && <p className="text-xs text-white/50">{t("loading")}</p>}
      {!markets.loading && markets.data && markets.data.length === 0 && (
        <p className="rounded-2xl bg-white/5 p-4 text-sm text-white/60" data-testid="no-markets">
          {lang === "id" ? "Pasar contoh belum tersedia di devnet. Coba Room Taruhan." : "Demo markets aren't on devnet yet. Try Bet Rooms."}
        </p>
      )}
      <div className="flex flex-col gap-3">
        {markets.data?.map((s, i) =>
          cat === "all" || s.copy.category === cat ? (
            <MarketCard
              key={s.pda.toBase58()}
              pda={s.pda.toBase58()}
              copy={s.copy}
              m={s.account}
              now={now}
              pos={positions.data?.[i]}
              onTraded={reload}
            />
          ) : null,
        )}
      </div>
    </div>
  );
}

"use client";
import { useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { SEED_MARKETS } from "@/data/seed";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { fetchMarketsBatch, fetchPositions, readClient } from "@/lib/chain";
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
  const pdas = useMemo(() => SEED_MARKETS.map((s) => new PublicKey(s.pda)), []);
  const markets = usePoll(() => fetchMarketsBatch(readClient(w.connection), pdas), 20000);
  const owner = w.publicKey?.toBase58();
  const positions = usePoll(
    w.publicKey && w.client ? () => fetchPositions(w.client!, w.publicKey!, pdas) : null,
    30000,
    [owner],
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
      <div className="flex flex-col gap-3">
        {SEED_MARKETS.map((s, i) =>
          cat === "all" || s.category === cat ? (
            <MarketCard
              key={s.pda}
              seed={s}
              m={markets.data?.[i] ?? null}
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

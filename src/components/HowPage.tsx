"use client";
import { useI18n } from "@/lib/i18n";

const C = {
  id: {
    h: "Cara kerja Duga",
    items: [
      ["1. Tanpa instal dompet", "Saat kamu membuka Duga, dompet 'burner' dibuat di browser dan diisi otomatis dengan 1.000 mUSDC uji coba + sedikit SOL devnet. Satu ketukan langsung trading, tanpa pop-up."],
      ["2. Pasar prediksi pm-AMM", "Harga YA/TIDAK ditentukan oleh pm-AMM (Moallemi & Robinson, Paradigm 2024) yang sudah berjalan di Solana. Likuiditasnya terpusat di sekitar 50% dan menyusut seiring waktu (L·√(T−t)), jadi penyedia likuiditas tidak habis saat pasar berakhir."],
      ["3. Room taruhan bareng teman", "Buat pertanyaan, bagikan tautan ke grup WhatsApp, dan teman memasang YA atau TIDAK. Setelah waktu pasang habis, room dibuka jadi pasar pm-AMM yang bisa diperdagangkan siapa pun. Pembuat room menetapkan hasil, lalu pemenang membagi pot secara on-chain."],
      ["4. Kenapa Solana", "Taruhan kecil (Rp ribuan) hanya masuk akal kalau biaya transaksi hampir nol dan konfirmasi cepat. Program pm-AMM, token YA/TIDAK, dan pot semuanya on-chain dan bisa diperiksa di Solscan."],
      ["5. Batasan (jujur)", "Ini demo DEVNET: uang uji coba, tanpa nilai nyata. Penetapan hasil masih manual oleh pembuat pasar/room (belum ada oracle). Kunci dompet burner tersimpan di browser, jadi jangan pernah dipakai untuk dana sungguhan."],
    ],
  },
  en: {
    h: "How Duga works",
    items: [
      ["1. No wallet install", "When you open Duga, a burner wallet is created in your browser and auto-funded with 1,000 test mUSDC plus a little devnet SOL. One tap to trade, no popups."],
      ["2. pm-AMM prediction markets", "YES/NO prices come from the pm-AMM (Moallemi & Robinson, Paradigm 2024), already live on Solana. Liquidity is concentrated around 50% and decays over time (L·√(T−t)), so LPs aren't wiped out at expiry."],
      ["3. Bet rooms with friends", "Write a question, share the link to your WhatsApp group, and friends stake YES or NO. When the betting window closes, the room launches into a pm-AMM market anyone can trade. The host resolves, and winners split the pot on-chain."],
      ["4. Why Solana", "Small bets only make sense when fees are near zero and confirmation is fast. The pm-AMM program, YES/NO tokens and the pot are all on-chain and checkable on Solscan."],
      ["5. Limits (honest)", "This is a DEVNET demo: test money, no real value. Resolution is still manual by the market/room creator (no oracle yet). The burner key lives in your browser, so never use it for real funds."],
    ],
  },
};

export default function HowPage() {
  const { lang } = useI18n();
  const c = C[lang];
  return (
    <div>
      <h1 className="text-2xl font-black">{c.h}</h1>
      <div className="mt-4 flex flex-col gap-3">
        {c.items.map(([h, p]) => (
          <div key={h} className="rounded-3xl bg-white/[0.04] p-4">
            <div className="font-bold">{h}</div>
            <p className="mt-1 text-sm leading-relaxed text-white/70">{p}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs text-white/40">
        Built on the open pm-AMM by PREDICT/Spark (program GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y) ·{" "}
        <a className="underline" href="https://github.com/profit44/duga" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </p>
    </div>
  );
}

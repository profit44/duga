"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "id" | "en";

const dict = {
  tagline: { id: "Tebak masa depan bareng teman. Di Solana.", en: "Call the future with friends. On Solana." },
  devnetBanner: {
    id: "DEVNET saja: uang uji coba (mUSDC), tidak bernilai nyata.",
    en: "DEVNET only: test money (mUSDC), no real value.",
  },
  markets: { id: "Pasar", en: "Markets" },
  rooms: { id: "Room Taruhan", en: "Bet Rooms" },
  how: { id: "Cara kerja", en: "How it works" },
  wallet: { id: "Dompet", en: "Wallet" },
  walletLoading: { id: "Menyiapkan dompet…", en: "Setting up wallet…" },
  walletFunding: { id: "Mengisi saldo uji coba…", en: "Funding test balance…" },
  walletReady: { id: "Siap", en: "Ready" },
  walletError: { id: "Gagal mengisi saldo", en: "Funding failed" },
  refill: { id: "Isi ulang", en: "Top up" },
  copyKey: { id: "Salin kunci (devnet)", en: "Copy key (devnet)" },
  newWallet: { id: "Dompet baru", en: "New wallet" },
  yes: { id: "YA", en: "YES" },
  no: { id: "TIDAK", en: "NO" },
  buyYes: { id: "Beli YA", en: "Buy YES" },
  buyNo: { id: "Beli TIDAK", en: "Buy NO" },
  sell: { id: "Jual", en: "Sell" },
  chance: { id: "peluang", en: "chance" },
  endsIn: { id: "Berakhir dalam", en: "Ends in" },
  ended: { id: "Sudah berakhir", en: "Ended" },
  resolvedAs: { id: "Hasil", en: "Resolved" },
  amount: { id: "Jumlah (mUSDC)", en: "Amount (mUSDC)" },
  youGet: { id: "Kamu dapat ≈", en: "You get ≈" },
  shares: { id: "token", en: "tokens" },
  fee: { id: "biaya 2%", en: "2% fee" },
  confirm: { id: "Konfirmasi", en: "Confirm" },
  sending: { id: "Mengirim…", en: "Sending…" },
  done: { id: "Berhasil!", en: "Done!" },
  viewTx: { id: "Lihat transaksi", en: "View transaction" },
  yourPosition: { id: "Posisi kamu", en: "Your position" },
  claim: { id: "Klaim kemenangan", en: "Claim winnings" },
  nothingToClaim: { id: "Tidak ada yang bisa diklaim", en: "Nothing to claim" },
  loading: { id: "Memuat…", en: "Loading…" },
  back: { id: "Kembali", en: "Back" },
  volumeNote: { id: "Harga dari pm-AMM on-chain", en: "Price from the on-chain pm-AMM" },
  createRoom: { id: "Buat room", en: "Create room" },
  roomQuestion: { id: "Pertanyaan taruhan", en: "Bet question" },
  roomQuestionPh: { id: "mis. Persib menang lawan Persija Sabtu ini?", en: "e.g. Will it rain at the match on Saturday?" },
  commitWindow: { id: "Waktu pasang taruhan", en: "Betting window" },
  marketWindow: { id: "Lama pasar setelah dibuka", en: "Market duration after launch" },
  minPot: { id: "Pot minimum (mUSDC)", en: "Minimum pot (mUSDC)" },
  creating: { id: "Membuat room…", en: "Creating room…" },
  share: { id: "Bagikan ke WhatsApp", en: "Share on WhatsApp" },
  copyLink: { id: "Salin tautan", en: "Copy link" },
  copied: { id: "Tersalin!", en: "Copied!" },
  stake: { id: "Pasang", en: "Stake" },
  pot: { id: "Pot", en: "Pot" },
  odds: { id: "Peluang dari taruhan", en: "Odds from stakes" },
  bettors: { id: "petaruh", en: "bettors" },
  phaseCommit: { id: "Taruhan dibuka", en: "Betting open" },
  phaseWaitLaunch: { id: "Menunggu dibuka jadi pasar", en: "Waiting to launch" },
  phaseLate: { id: "Terlambat dibuka: dana bisa ditarik", en: "Too late to launch: refunds open" },
  lateNote: {
    id: "Room harus dibuka jadi pasar paling lambat 5 menit sebelum waktu pasar berakhir. Karena terlambat, setiap petaruh bisa menarik taruhannya 1:1.",
    en: "A room must launch at least 5 minutes before its market end. It missed that, so every bettor can withdraw their stake 1:1.",
  },
  phaseLive: { id: "Pasar berjalan", en: "Market live" },
  phaseResolve: { id: "Menunggu hasil", en: "Waiting for result" },
  phaseSettled: { id: "Selesai", en: "Settled" },
  phaseRefund: { id: "Tidak jadi: dana bisa ditarik", en: "Did not launch: refunds open" },
  phaseVoid: { id: "Dibatalkan: dana dikembalikan", en: "Voided: stakes refunded" },
  launch: { id: "Buka jadi pasar", en: "Launch market" },
  resolveYes: { id: "Tetapkan: YA", en: "Resolve: YES" },
  resolveNo: { id: "Tetapkan: TIDAK", en: "Resolve: NO" },
  settle: { id: "Selesaikan pembayaran", en: "Settle payouts" },
  claimBet: { id: "Klaim bagian kamu", en: "Claim your share" },
  refund: { id: "Tarik dana", en: "Refund" },
  voidRoom: { id: "Batalkan (lewat batas)", en: "Void (past grace)" },
  tradeLaunched: { id: "Perdagangkan pasarnya", en: "Trade its market" },
  youAreHost: { id: "Kamu pembuat room ini", en: "You host this room" },
  yourStake: { id: "Taruhan kamu", en: "Your stake" },
  openRooms: { id: "Room aktif", en: "Active rooms" },
  myRooms: { id: "Room saya", en: "My rooms" },
  noRooms: { id: "Belum ada room. Buat yang pertama!", en: "No rooms yet. Create the first one!" },
  needSol: {
    id: "Saldo SOL devnet kurang untuk membuat room. Coba isi ulang, atau ikut room yang sudah ada.",
    en: "Not enough devnet SOL to create a room. Try a top-up, or join an existing room.",
  },
  winnerTakesPot: {
    id: "Pemenang membagi pot. Sebagian pot jadi likuiditas pm-AMM supaya orang lain bisa ikut trading.",
    en: "Winners split the pot. Part of the pot becomes pm-AMM liquidity so others can trade it.",
  },
  hostResolves: {
    id: "Pembuat room menetapkan hasil. Jika tidak, siapa pun bisa membatalkan setelah masa tenggang dan semua dana kembali.",
    en: "The host resolves the result. If they never do, anyone can void after the grace period and everyone is refunded.",
  },
};

export type Key = keyof typeof dict;

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string }>({
  lang: "id",
  setLang: () => {},
  t: (k) => dict[k].id,
});

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("id");
  useEffect(() => {
    const saved = localStorage.getItem("duga-lang");
    if (saved === "en" || saved === "id") setLangState(saved);
    else if (!navigator.language.toLowerCase().startsWith("id")) setLangState("en");
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("duga-lang", l);
  };
  return <Ctx.Provider value={{ lang, setLang, t: (k) => dict[k][lang] }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);

// Seeds Duga's demo markets on DEVNET from the builder keypair (stored outside the repo).
const fs = require("fs");
const { SECRETS, load, clientFor } = require("./common.cjs");
const OUT = process.env.SEED_OUT || "/workspace/solana-perps-hackathon/duga/src/data/seed.ts";
const STATE = process.env.SEED_STATE || "/workspace/solana-perps-hackathon/scripts/seed-state.json";

// End: Mon 21 Dec 2026 12:00 WIB = 05:00 UTC (after hackathon judging ends).
const END = Date.UTC(2026, 11, 21, 5, 0, 0) / 1000;

const MARKETS = [
  {
    key: "sol70", category: "crypto", bps: 4500,
    name: "SOL above $70 on Dec 20 2026 (CoinGecko)?",
    title: { id: "Harga SOL di atas $70 pada 20 Des 2026?", en: "Will SOL trade above $70 on Dec 20, 2026?" },
    resolution: {
      id: "YA jika harga SOL/USD CoinGecko pukul 23:59 WIB, 20 Des 2026 di atas $70. Saat pasar dibuat (3 Des 2026) harganya ±$66,8.",
      en: "YES if the CoinGecko SOL/USD price at 23:59 WIB on Dec 20, 2026 is above $70. When created (Dec 3, 2026) it was ~$66.8.",
    },
  },
  {
    key: "btc55", category: "crypto", bps: 4500,
    name: "BTC above $55k on Dec 20 2026 (CoinGecko)?",
    title: { id: "Bitcoin di atas $55.000 pada 20 Des 2026?", en: "Will Bitcoin trade above $55,000 on Dec 20, 2026?" },
    resolution: {
      id: "YA jika harga BTC/USD CoinGecko pukul 23:59 WIB, 20 Des 2026 di atas $55.000. Saat dibuat: ±$53.500.",
      en: "YES if the CoinGecko BTC/USD price at 23:59 WIB on Dec 20, 2026 is above $55,000. When created: ~$53,500.",
    },
  },
  {
    key: "idr", category: "local", bps: 5000,
    name: "USD/IDR JISDOR above 18,500 on Dec 18 2026?",
    title: { id: "Kurs JISDOR USD/IDR di atas Rp18.500 pada 18 Des 2026?", en: "Will the USD/IDR JISDOR rate be above Rp18,500 on Dec 18, 2026?" },
    resolution: {
      id: "YA jika kurs JISDOR Bank Indonesia tanggal 18 Des 2026 di atas Rp18.500 per USD. Jika tidak terbit hari itu, pakai kurs terbit terakhir sebelumnya.",
      en: "YES if Bank Indonesia's JISDOR rate for Dec 18, 2026 is above Rp18,500 per USD. If none is published that day, the last published rate before it is used.",
    },
  },
  {
    key: "rain", category: "local", bps: 6500,
    name: "Rain recorded in Purwokerto on Dec 20 2026 (BMKG)?",
    title: { id: "Purwokerto hujan pada 20 Des 2026 (data BMKG)?", en: "Will it rain in Purwokerto on Dec 20, 2026 (BMKG data)?" },
    resolution: {
      id: "YA jika data BMKG mencatat curah hujan > 0 mm di Purwokerto/Banyumas pada 20 Des 2026.",
      en: "YES if BMKG records rainfall > 0 mm for Purwokerto/Banyumas on Dec 20, 2026.",
    },
  },
  {
    key: "fifa", category: "sports", bps: 4000,
    name: "Indonesia FIFA ranking up in Dec 2026 update?",
    title: { id: "Ranking FIFA Timnas Indonesia naik di pembaruan Desember 2026?", en: "Will Indonesia's FIFA men's ranking improve in the Dec 2026 update?" },
    resolution: {
      id: "YA jika peringkat FIFA putra Indonesia di rilis resmi FIFA Desember 2026 lebih baik dari rilis sebelumnya. Jika tidak ada rilis sampai 20 Des 2026: TIDAK.",
      en: "YES if Indonesia's men's rank in FIFA's official December 2026 release is better than in the previous release. No release by Dec 20, 2026: NO.",
    },
  },
  {
    key: "outage", category: "tech", bps: 1500,
    name: "Solana mainnet halt before Dec 20 2026?",
    title: { id: "Mainnet Solana berhenti (halt) sebelum 20 Des 2026?", en: "Will Solana mainnet halt before Dec 20, 2026?" },
    resolution: {
      id: "YA jika status.solana.com atau Solana Foundation mengonfirmasi mainnet-beta berhenti memproduksi blok (halt) antara 3–20 Des 2026.",
      en: "YES if status.solana.com or the Solana Foundation confirms mainnet-beta stopped producing blocks (a halt) between Dec 3 and Dec 20, 2026.",
    },
  },
];

const ROOMS = [
  {
    key: "room-btc-week",
    name: "Duga: BTC higher on Dec 14 than on Dec 7 2026?",
    title: { id: "BTC lebih tinggi pada 14 Des daripada 7 Des 2026?", en: "Will BTC be higher on Dec 14 than on Dec 7, 2026?" },
    // betting open until Tue 8 Dec 2026 20:00 WIB (13:00 UTC), market 6 days after
    commitEnd: Date.UTC(2026, 11, 8, 13, 0, 0) / 1000,
    marketDurationSecs: 6 * 86400,
    minTotal: 10,
  },
];

(async () => {
  const kp = load(`${SECRETS}/builder-devnet.json`);
  const { conn, client } = await clientFor(kp);
  console.log("builder", kp.publicKey.toBase58(), (await conn.getBalance(kp.publicKey)) / 1e9, "SOL");
  const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : { markets: {}, rooms: {} };
  const now = Math.floor(Date.now() / 1000);
  for (const m of MARKETS) {
    if (state.markets[m.key]) continue;
    const r = await client.send.createMarket({ name: m.name, durationSecs: END - now, initialPriceBps: m.bps, depositUsdc: 100 });
    state.markets[m.key] = { pda: r.marketPda, marketId: r.marketId, sig: r.signature };
    fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
    console.log("market", m.key, r.marketPda, r.signature);
  }
  for (const rm of ROOMS) {
    if (state.rooms[rm.key]) continue;
    const t = Math.floor(Date.now() / 1000);
    const r = await client.send.createBetVault({
      name: rm.name, commitDurationSecs: rm.commitEnd - t, marketDurationSecs: rm.marketDurationSecs, minTotal: rm.minTotal, voidGraceSecs: 86400,
    });
    state.rooms[rm.key] = { pda: r.betVaultPda, sig: r.signature };
    fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
    console.log("room", rm.key, r.betVaultPda, r.signature);
  }
  const seedMarkets = MARKETS.map((m) => ({ pda: state.markets[m.key].pda, marketId: state.markets[m.key].marketId, category: m.category, title: m.title, resolution: m.resolution }));
  const seedRooms = ROOMS.map((r) => ({ pda: state.rooms[r.key].pda, title: r.title }));
  const src = fs.readFileSync(OUT, "utf8").replace(/export const SEED_MARKETS[\s\S]*$/, "");
  fs.writeFileSync(OUT, src + `export const SEED_MARKETS: SeedMarket[] = ${JSON.stringify(seedMarkets, null, 2)};\nexport const SEED_ROOMS: SeedRoom[] = ${JSON.stringify(seedRooms, null, 2)};\n`);
  console.log("wrote", OUT, "balance", (await conn.getBalance(kp.publicKey)) / 1e9);
})().catch((e) => { console.error(e); process.exit(1); });

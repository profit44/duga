# Duga: prediction markets and friend bet rooms on Solana (devnet)

**Duga** (Javanese/Indonesian *"duga"*: to guess, to predict) is a mobile-first, bilingual (Bahasa Indonesia / English) prediction-market app built on the open **pm-AMM** on Solana.

- **Markets:** trade YES/NO on questions people actually talk about (crypto prices, the rupiah, rain in Purwokerto, Timnas Indonesia), priced by the pm-AMM curve.
- **Bet rooms:** write a question, share the link to your WhatsApp group, and friends stake YES or NO. When the betting window closes, the room **launches into a live pm-AMM market** anyone can trade. The host resolves it, and winners split the pot on-chain.
- **One tap, no wallet install:** every visitor gets a devnet burner wallet that's funded automatically. Judges can trade in seconds.

> ⚠️ **DEVNET ONLY.** All balances are test tokens (mUSDC, devnet SOL) with **no real value**. Nothing here touches mainnet.

**Live demo (devnet):** https://duga-profit44.vercel.app  
**Demo video:** [docs/duga-demo.mp4](./docs/duga-demo.mp4) (83 s; recorded headlessly on a local validator running the real pm-AMM program cloned from devnet; see TESTING.md)
**Built for:** Solana Foundation, *Perps and Prediction Markets* hackathon (Dec 1–8, 2026)

---

## Why this, why now

Prediction markets are among the busiest corners of crypto, but most products are English-first, desktop-first and built for large, global questions. Most real betting between friends is small, local and social, and it happens in group chats on trust ("loser buys coffee"). Duga turns that into:

1. a **link you paste in WhatsApp**,
2. stakes held **on-chain** instead of on trust,
3. odds set by the crowd's stakes, then a **real AMM market** others can join,
4. settlement in mUSDC that anyone can verify on Solscan.

## Why Solana

- Bets of 1–5 USDC only make sense when fees are near zero and confirmation takes about a second.
- The pm-AMM (Moallemi & Robinson, Paradigm 2024) is already deployed as an open Anchor program (`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`) with a TypeScript SDK. Duga composes on it instead of rebuilding an AMM.
- YES/NO outcome tokens are plain SPL tokens, so positions are portable and verifiable.

## Why the pm-AMM (instead of an order book / LMSR / CPMM)

- **Thin, small markets:** a friends' room has no market makers, so an order book would sit empty. An AMM always quotes a price.
- **Outcome tokens:** a constant-product pool or LMSR bleeds LP value unevenly and nearly wipes LPs out at expiry. The pm-AMM has uniform loss-vs-rebalancing, and its dynamic form scales liquidity by `L·√(T−t)`, so LPs are expected to keep about half their value instead of losing it all.
- **Bet vault primitive:** the stakes set the launch odds, and part of the pot becomes AMM liquidity. That is exactly the "group bet → public market" flow Duga needs.

## What works (tested; see [TESTING.md](./TESTING.md))

All features below passed end-to-end tests on a **local Solana validator running the real pm-AMM program bytecode cloned from devnet**. On the live **devnet** site, the pages, the burner wallet and mUSDC funding were verified. Seeded markets and the gas sponsor go live once Duga's devnet keys receive devnet SOL (see *Devnet status*).

| Feature | Status |
|---|---|
| Burner wallet auto-created + auto-funded with 1000 mUSDC from the pm-AMM faucet | ✅ (also on live devnet) |
| Devnet SOL gas drip (`/api/gas`) and room-launch sponsor (`/api/sponsor`) | ⚠️ Deployed. Only the "sponsor empty" path has been tested live; a real transfer hasn't been tested yet because the sponsor key has no devnet SOL |
| Seeded markets with on-chain prices, countdowns and bilingual titles + resolution rules | ✅ |
| One-tap buy YES/NO (5 mUSDC) from the market card | ✅ |
| Market detail: buy/sell any amount with exact quotes (2% fee shown) and 1% slippage guard | ✅ |
| Positions and claim winnings after resolution | ✅ |
| Bet rooms: create, share link (WhatsApp / copy), stake YES/NO | ✅ |
| Room launch into a pm-AMM market and outside trading | ✅ |
| Host resolves → anyone settles → winners claim; losers can't claim | ✅ |
| Refunds for rooms that can't launch: one-sided or too late (tested); below the minimum pot uses the same refund path (not separately tested) | ✅ |
| Void a launched room the host never resolves, after the grace period | ✅ |
| Bahasa Indonesia / English toggle, mobile layout | ✅ |

## Honest limits

- **Devnet only.** Burner keys live in `localStorage`. Never use them for real funds.
- **Resolution is manual** (by the market/room creator), as in the underlying pm-AMM. There is no oracle yet. Seeded markets are created and resolved by the Duga builder key, following the written rule shown on each market page.
- The gas drip / launch sponsor is a small devnet-SOL faucet with basic limits. It's meant for demo use, not production.
- Seeded markets start at the builder's prior (e.g. 45%), not at a crowd price.
- Built during the hackathon window (Dec 3–8, 2026). Uses open-source components from the pm-AMM kit (burner + quote helpers, MIT), credited in the source.

## Architecture

```
Browser (Next.js 15, React 19, Tailwind)              Solana devnet
┌─────────────────────────────────────────┐      ┌─────────────────────────────────┐
│ Burner wallet (localStorage keypair)     │─────▶│ pm-AMM program GV1FMG…N16y      │
│  • @pm-amm/sdk client (signs locally)    │ RPC  │  • binary markets (YES/NO SPL)  │
│  • exact quotes (pm-amm-helpers)         │      │  • bet vaults (rooms)           │
│ Pages: / markets · /market/[pda]         │      │ mUSDC mint 3WQ8…MEWZ (test)     │
│        /rooms · /room/[pda] · /how       │      └─────────────────────────────────┘
└──────────────┬──────────────────────────┘                    ▲
               │ POST /api/faucet (mUSDC)                       │
               ▼                                                │
   pm-AMM devnet faucet (external)                              │
               │ POST /api/gas · /api/sponsor                   │
               ▼                                                │
   Vercel serverless routes (Duga) ── devnet SOL transfers ─────┘
     • genesis-hash check: refuses anything that isn't devnet
     • /api/gas: small SOL drip to near-empty burners (rate limited)
     • /api/sponsor: tops up a room host only when that room is launchable
```

- `src/lib/burner.ts`, `src/lib/wallet.tsx`: burner wallet, funding, signing client
- `src/lib/pm-amm-helpers.ts`: exact swap quotes (from the pm-AMM kit)
- `src/lib/rooms.ts`: room phase machine (commit → launch → live → resolve → settle/claim, refund, void)
- `src/data/seed.ts`: bilingual copy for seeded markets/rooms, keyed by on-chain name. The markets themselves are discovered on-chain at runtime (authority = Duga builder key), so seeding needs no redeploy.
- `scripts/seed.cjs`, `scripts/bootstrap.cjs`: create the seeded markets/room on devnet; bootstrap waits for a little devnet SOL, mines more with `devnet-pow`, seeds, and keeps the sponsor key topped up (keys are read from outside the repo)
- `src/app/api/gas`, `src/app/api/sponsor`: devnet-only SOL sponsor routes (key from the `SPONSOR_SECRET_KEY` env var, never in git)

## How to try it (judges)

1. Open the live demo on your phone. A burner wallet is created and funded automatically (watch the chip top-right turn green with **1000 mUSDC**).
2. **Markets:** tap **YA · 5 mUSDC** / **TIDAK · 5 mUSDC** on any card, or open a market to buy/sell any amount.
3. **Rooms:** go to *Room Taruhan*, type a question, pick a betting window, and create. Stake YES. Open the room link in a second browser (or incognito) and stake NO. After the window, tap **Launch market**, then trade it.
4. Toggle **ID · en** for English.
5. Every action links to the transaction on Solscan (devnet).

## Devnet status

The public devnet airdrop is closed and the pm-AMM faucet's devnet-SOL reserve was empty while this was built. So the devnet builder key (`GMyqmSiSMrZ3cYofW5rnwXjdbBPojUsgVun1Z9FqVSbF`) and sponsor key (`4ygD7d2FuH9o2JyYaaotQHdn5aizhyhPPpWDVT8Dx6To`) need a one-time devnet SOL top-up before the seeded markets appear and burners get gas. Until then, the live site shows its pages and funds burners with mUSDC, but transactions can't pay fees.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000, uses the public devnet RPC
# optional
NEXT_PUBLIC_RPC_URL=<your devnet RPC>   # e.g. a free Helius devnet endpoint
SPONSOR_SECRET_KEY=<devnet-only keypair JSON array>   # enables /api/gas and /api/sponsor
```

## Testing

See [`TESTING.md`](./TESTING.md) for what was run and the results.

## Credits

- pm-AMM engine, SDK, burner kit and helpers: PREDICT / Spark ([predict-pm-amm.dev](https://predict-pm-amm.dev), MIT)
- Paradigm, *pm-AMM: A Uniform AMM for Prediction Markets* (Moallemi & Robinson, 2024)

MIT License.

# Testing Duga

Everything here was actually run. Raw result files are in [`docs/test-results/`](./docs/test-results).
Times are WIB (UTC+7), 3 Dec 2026.

## Where tests ran, and why

- **Local validator, real program.** `solana-test-validator` (Agave 4.4.2) with the **pm-AMM program (`GV1FMG…N16y`) and Metaplex cloned from devnet**, so the on-chain bytecode is the same as devnet's. The only change is a local mUSDC mint whose authority we hold, which lets the tests mint test dollars.
  Why local: while building, the public devnet airdrop was closed (HTTP 410) and the pm-AMM faucet's devnet-SOL reserve was empty, so the devnet keys had no SOL for fees.
- **Live devnet site** (https://duga-profit44.vercel.app): page loads, the burner wallet, mUSDC funding and the API routes' guard paths.

## 1. Protocol flows (script: `scripts/e2e-local.cjs`, SDK calls signed by fresh keypairs)

| Flow | Result |
|---|---|
| createMarket (100 mUSDC liquidity) | PASS |
| buy YES 5 mUSDC: tokens = quote (9.651584 vs 9.651583 quoted), price 0.500→0.515 | PASS |
| buy NO 3 mUSDC | PASS |
| sell half YES: received 2.373897 (quoted 2.373896) | PASS |
| resolveMarket YES → claimWinnings pays 1 mUSDC per winning YES | PASS |
| createBetVault (room), cost 0.0072 SOL | PASS |
| betCommit ×3 (YES 10, NO 6, YES 4) → pot 20 | PASS |
| refundBet on a one-sided room (+12) | PASS |
| launchBetVault → pm-AMM market, cost 0.041 SOL | PASS |
| outsider trades the launched market | PASS |
| resolveBetVault (host) → settleBetVault by a *friend* (permissionless) | PASS |
| claimBet winners pro-rata: host (10 YES) +15.70, friend2 (4 YES) +6.28 | PASS |
| loser (NO side) gets nothing: tx succeeds, balance delta 0 | PASS |
| late room: launch with < 300s market time left → rejected `InvalidDuration` | PASS (expected rejection) |
| refundBet for both stakers on an unlaunched late room | PASS |
| void flow (launched room, never resolved, grace passed): voidBetVault by a friend after grace → claimBet returns stakes (host +6.999999 of 7, friend +5 of 5) | PASS |

Findings that changed the app:
- The program requires market duration ≥ 300s and void grace ≥ 300s. A launch needs ≥ 300s of market time left. The app removed the 5-minute market option and shows a **"too late: refunds open"** phase.
- `voidBetVault` fails on an **unlaunched** room (`AccountOwnedByWrongProgram`), because there is no market yet. The app only offers void for launched rooms, and unlaunched rooms use refund.

## 2. UI end-to-end (Playwright, Chrome, 390×844 phone viewport, `scripts/ui-local.cjs`)

Real clicks in the production build (`next build && next start`), wired to the local validator.

| Test | Result |
|---|---|
| Home renders 6 seeded markets with on-chain prices (42% 45% 50% 65% 40% 15%) | PASS |
| One-tap YES 5 mUSDC from the card: price 42% → 44% | PASS |
| Market detail: buy NO 10 with the exact quote shown ("≈ 16.97 token · fee 2% 0.2 mUSDC") | PASS |
| Sell 100% YES | PASS |
| Position shown | PASS |
| ID → EN toggle | PASS |
| No page errors | PASS |
| Create a room via the form (2 min betting, 30 min market) | PASS |
| Host stakes YES 10 | PASS |
| Friend opens the shared link in another browser and stakes NO 5 → pot 15 | PASS |
| Host taps **Launch market** after the window | PASS |
| Friend trades the launched market | PASS |
| Host resolves YES via UI → settle via UI → winner claims (+12 mUSDC) | PASS* |
| Loser sees no claim button; phase "Selesai" | PASS* |

\*The settle/claim UI run used the build from just before two small changes: void is now restricted to launched rooms, and seeded copy is looked up by on-chain name. The resolve/settle/claim code paths didn't change.

## 3. Live devnet site

| Check | Result |
|---|---|
| `/`, `/rooms`, `/how` return 200; devnet banner shown | PASS |
| New burner wallet auto-created and funded with **1000 mUSDC** by the pm-AMM devnet faucet | PASS |
| Faucet SOL: `solSkipped: "reserve"` (the faucet is empty), so burners get 0 SOL | observed |
| `/api/gas` with an empty sponsor key: clear error, no crash | PASS |
| Seeded markets on devnet | **NOT YET**: waiting for devnet SOL (see README → Devnet status) |
| Trades on devnet | **NOT YET**: burners have no SOL for fees until the sponsor key is funded |
| `/api/gas` and `/api/sponsor` actually transferring devnet SOL | **NOT TESTED**: the sponsor key has no devnet SOL |

## Re-running

```bash
# local validator with pm-AMM cloned from devnet (see scripts/ for paths)
DUGA_LOCAL=1 ONLY=market|room|late|void node scripts/e2e-local.cjs
ONLY=markets|room|settle node scripts/ui-local.cjs      # needs the app built with NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8899 on :3418
```

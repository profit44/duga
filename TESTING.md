# Testing Duga

Everything here was actually run. Raw result files are in [`docs/results/`](./docs/results).
Times are WIB (UTC+7), 3 Dec 2026.

## Where tests ran, and why

- **Local validator, real program.** `solana-test-validator` (Agave 4.4.2) with the **pm-AMM program (`GV1FMG…N16y`) and Metaplex cloned from devnet**, so the on-chain bytecode is the same as devnet's. The only change is a local mUSDC mint whose authority we hold, which lets the tests mint test dollars.
  Why local first: while building, the public devnet airdrop was closed (HTTP 410) and the pm-AMM faucet's devnet-SOL reserve was empty, so the devnet keys had no SOL. After devnet SOL arrived, the same UI tests were run live (section 3).
- **Live devnet site** (https://duga-profit44.vercel.app): the full UI flow, see section 3.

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

## 3. Live devnet site (https://duga-profit44.vercel.app), run 3 Dec 2026 ~23:05–23:20 WIB

Same Playwright suite (`e2e/ui-live.cjs`, phone viewport) against the deployed app and the real public devnet. Test wallets were the app's own auto-created burners (faucet + gas drip), except the settle test, whose room was created by a script with a devnet-funded key so the market could end in 7 minutes.

| Check | Result |
|---|---|
| `/`, `/rooms`, `/how` return 200; devnet banner shown | PASS |
| New burner auto-created, funded with **1000 mUSDC** (pm-AMM faucet) **and 0.02 devnet SOL** (`/api/gas`) | PASS |
| 6 seeded markets on devnet render with on-chain prices (45% 45% 50% 65% 40% 15%) | PASS |
| One-tap YES 5 mUSDC on a card: price 45% → 47% | PASS |
| Detail: buy NO 10 with exact quote (≈ 17.92 tokens, fee 0.2); sell 100% YES; position shown; ID→EN toggle; no page errors | PASS (7/7) |
| Create room via UI → host stakes YES 10 → friend opens the shared link in another browser and stakes NO 5 (pot 15) | PASS |
| Host launches the room into a pm-AMM market; the host had under 0.045 SOL, so `/api/sponsor` topped up the host first | PASS |
| Friend trades the launched room market | PASS (5/5) |
| Resolve YES via UI → settle via UI → winner claims (+11.999999 mUSDC of 12) → loser sees no claim button, phase "Selesai" | PASS (5/5) |
| `/api/gas` and `/api/sponsor` actually transfer devnet SOL | PASS (used by the runs above) |

Seeded on devnet by the builder key `GMyqmS…VSbF` on 3 Dec 2026 23:00 WIB:
`Hc569L8ArPmGT18guzgERAZ7yJ1MpkBcNv5jC9GzM2B2` (SOL>$70), `mmKfZnrceqVKUDe5hcxcncfc9HX4kcEcPqacsobLZ6b` (BTC>$55k), `3kB6boN8dWFV6svgFK69EREyUd7aVMqfwMNDmtqJnX2J` (JISDOR), `EifHZ68FH856XAjKdqx4CZHh7Fa5RMsaA2HmqWXNpZhQ` (rain), `6GPt5XY3LbuujJx7cyAet5WkAbYZ2xcgdjWsKBRbrneY` (FIFA), `A6RQcmUbDH7HzjF4zhFCnSUikAvRca3dHFhZvD3VbTcv` (Solana halt), room `BhACCFYib7SakFbxfMCzNgtD9F5fZu9RXLzCFEeGDbDx` (betting open until 8 Dec 20:00 WIB).

Not re-run on live devnet (only on the local validator): the SDK script suites for late-room refunds and void. Raw results: `docs/results/test-results-ui-live-*.json`.

## Re-running

```bash
# local validator with pm-AMM cloned from devnet (see scripts/ for paths)
DUGA_LOCAL=1 ONLY=market|room|late|void node scripts/e2e-local.cjs
ONLY=markets|room|settle node scripts/ui-local.cjs
# live devnet: ONLY=markets|room|settle node e2e/ui-live.cjs  (needs a devnet-funded builder key outside the repo)      # needs the app built with NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8899 on :3418
```

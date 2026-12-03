"use client";
import { PublicKey } from "@solana/web3.js";
import type { MarketAccount, PmAmmClient, SwapDirection } from "@pm-amm/sdk";
import { minOutput, quoteSwap } from "./pm-amm-helpers";

/** Swap with an exact quote and 1% slippage. amountRaw in 6dp units. Re-fetches the market first. */
export async function swapExact(client: PmAmmClient, market: PublicKey, dir: SwapDirection, amountRaw: number) {
  const m = (await client.fetchMarket(market)) as MarketAccount | null;
  if (!m) throw new Error("market not found");
  const q = quoteSwap(m, dir, amountRaw);
  if (q.out <= 0) throw new Error("quote is zero");
  return client.send.swap(market, dir, amountRaw, minOutput(q, 100));
}

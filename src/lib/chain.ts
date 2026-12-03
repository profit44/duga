"use client";
import { Connection, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { PmAmmClient, type MarketAccount } from "@pm-amm/sdk";
import { DEVNET } from "./config";

let ro: PmAmmClient | null = null;
export function readClient(conn?: Connection) {
  if (!ro) ro = PmAmmClient.readOnly(conn ?? new Connection(DEVNET.rpc, "confirmed"), DEVNET.programId, DEVNET.usdcMint);
  return ro;
}

export async function fetchMarketsBatch(client: PmAmmClient, pdas: PublicKey[]): Promise<(MarketAccount | null)[]> {
  if (pdas.length === 0) return [];
  const ns = client.program.account as unknown as {
    market: { fetchMultiple(a: PublicKey[]): Promise<(MarketAccount | null)[]> };
  };
  return ns.market.fetchMultiple(pdas);
}

/** YES/NO token balances (raw 6dp) of `owner` in each market, in one RPC call. */
export async function fetchPositions(
  client: PmAmmClient,
  owner: PublicKey,
  markets: PublicKey[],
): Promise<{ yes: number; no: number }[]> {
  if (markets.length === 0) return [];
  const atas = markets.flatMap((m) => [
    getAssociatedTokenAddressSync(client.yesMint(m), owner, true),
    getAssociatedTokenAddressSync(client.noMint(m), owner, true),
  ]);
  const infos = await client.connection.getMultipleParsedAccounts(atas);
  const amt = (i: number) => {
    const v = infos.value[i];
    const data = v?.data as { parsed?: { info?: { tokenAmount?: { amount?: string } } } } | undefined;
    return Number(data?.parsed?.info?.tokenAmount?.amount ?? 0);
  };
  return markets.map((_, i) => ({ yes: amt(2 * i), no: amt(2 * i + 1) }));
}

import { BUILDER, MARKET_COPY, MARKET_ORDER, type SeedCopy } from "@/data/seed";
import { decodeName } from "./format";

export interface SeededMarket {
  pda: PublicKey;
  account: MarketAccount;
  name: string;
  copy: SeedCopy;
}

/** Duga's seeded markets, discovered on-chain: authority = builder key, name in MARKET_COPY. One RPC call. */
export async function fetchSeededMarkets(client: PmAmmClient): Promise<SeededMarket[]> {
  const ns = client.program.account as unknown as {
    market: { all(f: unknown[]): Promise<{ publicKey: PublicKey; account: MarketAccount }[]> };
  };
  const all = await ns.market.all([{ memcmp: { offset: 8, bytes: BUILDER } }]);
  const byName = new Map<string, SeededMarket>();
  for (const { publicKey, account } of all) {
    const name = decodeName(account.name as unknown as number[]);
    const copy = MARKET_COPY[name];
    if (!copy) continue;
    const prev = byName.get(name);
    if (!prev || account.marketId.toNumber() > prev.account.marketId.toNumber()) byName.set(name, { pda: publicKey, account, name, copy });
  }
  return MARKET_ORDER.map((n) => byName.get(n)).filter((x): x is SeededMarket => !!x);
}

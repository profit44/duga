"use client";
import type { BetVaultAccount, PmAmmClient } from "@pm-amm/sdk";
import { PublicKey } from "@solana/web3.js";
import { ROOM_PREFIX } from "./config";
import { decodeName } from "./format";

export type Phase = "commit" | "waitLaunch" | "late" | "refund" | "live" | "resolve" | "settled" | "void";

export function roomTitle(v: BetVaultAccount) {
  const n = decodeName(v.name);
  return n.startsWith(ROOM_PREFIX) ? n.slice(ROOM_PREFIX.length) : n;
}

export function canLaunch(v: BetVaultAccount) {
  const y = v.yesTotal.toNumber();
  const n = v.noTotal.toNumber();
  const total = y + n;
  if (total < v.minTotal.toNumber() || y === 0 || n === 0) return false;
  const bps = (y * 10000) / total;
  return bps >= 100 && bps <= 9900;
}

export function roomPhase(v: BetVaultAccount, now: number): Phase {
  if (v.voided) return "void";
  if (v.settled) return "settled";
  if (v.refunding) return "refund";
  if (!v.launched) {
    if (now < v.commitEndTs.toNumber()) return "commit";
    if (!canLaunch(v)) return "refund";
    // The program needs >= 300 s of market time left at launch (InvalidDuration otherwise).
    return now < v.marketEndTs.toNumber() - 330 ? "waitLaunch" : "late";
  }
  if (now < v.marketEndTs.toNumber()) return "live";
  return "resolve";
}

const MY_KEY = "duga-my-rooms";
export function myRooms(): string[] {
  try {
    return JSON.parse(localStorage.getItem(MY_KEY) || "[]");
  } catch {
    return [];
  }
}
export function addMyRoom(pda: string) {
  const s = new Set(myRooms());
  s.add(pda);
  localStorage.setItem(MY_KEY, JSON.stringify([...s]));
}

export async function fetchDugaRooms(client: PmAmmClient) {
  const all = await client.fetchAllBetVaults();
  return all
    .filter((r) => decodeName(r.account.name).startsWith(ROOM_PREFIX))
    .sort((a, b) => b.account.vaultId.toNumber() - a.account.vaultId.toNumber());
}

export async function fetchBetVaultsBatch(client: PmAmmClient, pdas: PublicKey[]) {
  if (!pdas.length) return [];
  const ns = client.program.account as unknown as {
    betVault: { fetchMultiple(a: PublicKey[]): Promise<(BetVaultAccount | null)[]> };
  };
  return ns.betVault.fetchMultiple(pdas);
}

/** Anyone may void once the market end + grace period has passed and nothing was settled. */
export function voidOpen(v: BetVaultAccount, now: number, marketResolved: boolean) {
  return !v.settled && !v.voided && !marketResolved && now > v.marketEndTs.toNumber() + v.voidGraceSecs.toNumber();
}

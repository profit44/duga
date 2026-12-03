import "server-only";
import { Connection, Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { DEVNET } from "@/lib/config";

export const DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";

export function loadSponsor(): Keypair | null {
  const raw = process.env.SPONSOR_SECRET_KEY;
  if (!raw) return null;
  try {
    const t = raw.trim();
    return t.startsWith("[") ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(t))) : Keypair.fromSecretKey(bs58.decode(t));
  } catch {
    return null;
  }
}

/** Connection that refuses to work unless it is Solana devnet. */
export async function devnetConnection(): Promise<Connection | null> {
  const conn = new Connection(DEVNET.rpc, "confirmed");
  try {
    return (await conn.getGenesisHash()) === DEVNET_GENESIS ? conn : null;
  } catch {
    return null;
  }
}

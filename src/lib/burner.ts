/**
 * Burner wallets for Duga (adapted from the pm-AMM burner kit, MIT):
 * https://predict-pm-amm.dev/burner/burner.ts
 *
 * DEVNET ONLY: the secret key lives in localStorage. Never use with real funds.
 */
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, Transaction, VersionedTransaction } from "@solana/web3.js";
import { AnchorProvider } from "@anchor-lang/core";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { PmAmmClient } from "@pm-amm/sdk";
import bs58 from "bs58";
import { DEVNET } from "./config";

export const STORAGE_KEY = "duga-burner-devnet";

export function loadOrCreateBurner(storageKey = STORAGE_KEY): Keypair {
  const saved = localStorage.getItem(storageKey);
  if (saved) {
    try {
      return Keypair.fromSecretKey(bs58.decode(saved));
    } catch {
      /* corrupted: replace */
    }
  }
  const kp = Keypair.generate();
  localStorage.setItem(storageKey, bs58.encode(kp.secretKey));
  return kp;
}

export const exportBurner = (k = STORAGE_KEY) => localStorage.getItem(k);
export function importBurner(secret: string, k = STORAGE_KEY): Keypair {
  const kp = Keypair.fromSecretKey(bs58.decode(secret.trim()));
  localStorage.setItem(k, bs58.encode(kp.secretKey));
  return kp;
}
export const resetBurner = (k = STORAGE_KEY) => localStorage.removeItem(k);

export interface Balances {
  sol: number;
  usdc: number;
}

export async function getBalances(connection: Connection, owner: PublicKey): Promise<Balances> {
  const ata = getAssociatedTokenAddressSync(DEVNET.usdcMint, owner);
  const [lamports, usdc] = await Promise.all([
    connection.getBalance(owner),
    connection
      .getTokenAccountBalance(ata)
      .then((b) => Number(b.value.uiAmount ?? 0))
      .catch(() => 0),
  ]);
  return { sol: lamports / LAMPORTS_PER_SOL, usdc };
}

export type FundResult =
  | { funded: true; signature: string; usdc: number; sol: number }
  | { funded: false; reason: string; retryAfterSecs?: number };

export async function fundBurner(connection: Connection, owner: PublicKey): Promise<FundResult> {
  try {
    const res = await fetch(DEVNET.faucetUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wallet: owner.toBase58(), role: "player" }),
    });
    const body = await res.json();
    if (!res.ok) {
      const retry = Number(res.headers.get("Retry-After")) || undefined;
      return { funded: false, reason: body.error ?? `faucet ${res.status}`, retryAfterSecs: retry };
    }
    await connection.confirmTransaction(body.signature, "confirmed");
    return { funded: true, signature: body.signature, usdc: body.amount, sol: body.sol ?? 0 };
  } catch (e) {
    return { funded: false, reason: `faucet unreachable (${e instanceof Error ? e.message : String(e)})` };
  }
}

export const LOW = { sol: 0.003, usdc: 10 };

/** Ask Duga's devnet gas sponsor for a little devnet SOL (fees). Never throws. */
export async function requestGas(connection: Connection, owner: PublicKey): Promise<string | null> {
  try {
    const r = await fetch("/api/gas", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wallet: owner.toBase58() }),
    });
    const j = await r.json();
    if (!r.ok || !j.ok) return j.error ?? `gas ${r.status}`;
    if (j.signature) await connection.confirmTransaction(j.signature, "confirmed");
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

export async function ensureFunded(connection: Connection, owner: PublicKey) {
  let before = await getBalances(connection, owner);
  if (before.sol >= LOW.sol && before.usdc >= LOW.usdc) return { balances: before, fund: null as FundResult | null, gasError: null as string | null };
  let fund: FundResult | null = null;
  if (before.usdc < LOW.usdc || before.sol < LOW.sol) {
    fund = await fundBurner(connection, owner);
    if (fund.funded) before = await getBalances(connection, owner);
  }
  let gasError: string | null = null;
  if (before.sol < LOW.sol) {
    gasError = await requestGas(connection, owner);
    before = await getBalances(connection, owner);
  }
  return { balances: before, fund, gasError };
}

export function keypairWallet(kp: Keypair) {
  const sign = <T extends Transaction | VersionedTransaction>(tx: T): T => {
    if (tx instanceof VersionedTransaction) tx.sign([kp]);
    else tx.partialSign(kp);
    return tx;
  };
  return {
    publicKey: kp.publicKey,
    payer: kp,
    signTransaction: async <T extends Transaction | VersionedTransaction>(tx: T) => sign(tx),
    signAllTransactions: async <T extends Transaction | VersionedTransaction>(txs: T[]) => txs.map(sign),
  };
}

export function createBurnerClient(connection: Connection, kp: Keypair): PmAmmClient {
  const provider = new AnchorProvider(connection, keypairWallet(kp), { commitment: "confirmed" });
  return PmAmmClient.fromProvider(provider, DEVNET.programId, DEVNET.usdcMint);
}

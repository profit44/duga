"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import type { PmAmmClient } from "@pm-amm/sdk";
import { DEVNET } from "./config";
import {
  type Balances,
  createBurnerClient,
  ensureFunded,
  exportBurner,
  fundBurner,
  requestGas,
  getBalances,
  loadOrCreateBurner,
  resetBurner,
} from "./burner";

export type WalletStatus = "loading" | "funding" | "ready" | "error";

interface WalletCtx {
  connection: Connection;
  publicKey: PublicKey | null;
  client: PmAmmClient | null;
  balances: Balances | null;
  status: WalletStatus;
  error: string | null;
  refresh: () => Promise<void>;
  topUp: () => Promise<void>;
  exportKey: () => string | null;
  reset: () => void;
}

const Ctx = createContext<WalletCtx | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const connection = useMemo(() => new Connection(DEVNET.rpc, "confirmed"), []);
  const [keypair, setKeypair] = useState<Keypair | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [status, setStatus] = useState<WalletStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setKeypair(loadOrCreateBurner()), []);
  const client = useMemo(() => (keypair ? createBurnerClient(connection, keypair) : null), [connection, keypair]);
  const publicKey = useMemo(() => keypair?.publicKey ?? null, [keypair]);

  useEffect(() => {
    if (!keypair) return;
    let cancelled = false;
    setStatus("funding");
    ensureFunded(connection, keypair.publicKey)
      .then(({ balances, fund, gasError }) => {
        if (cancelled) return;
        setBalances(balances);
        if (balances.sol === 0 || balances.usdc === 0) {
          setError(balances.usdc === 0 && fund && !fund.funded ? fund.reason : gasError ?? "no devnet SOL for fees");
          setStatus("error");
        } else {
          setError(null);
          setStatus("ready");
        }
      })
      .catch((e) => {
        if (cancelled) return;
        setError(String(e?.message ?? e));
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [connection, keypair]);

  const refresh = useCallback(async () => {
    if (keypair) setBalances(await getBalances(connection, keypair.publicKey));
  }, [connection, keypair]);

  const topUp = useCallback(async () => {
    if (!keypair) return;
    setStatus("funding");
    const r = await fundBurner(connection, keypair.publicKey);
    let b = await getBalances(connection, keypair.publicKey);
    let gasErr: string | null = null;
    if (b.sol < 0.004) {
      gasErr = await requestGas(connection, keypair.publicKey);
      b = await getBalances(connection, keypair.publicKey);
    }
    setBalances(b);
    setError(!r.funded && b.usdc < 10 ? r.reason : gasErr);
    setStatus(b.sol > 0 && b.usdc > 0 ? "ready" : "error");
  }, [connection, keypair]);

  const value: WalletCtx = {
    connection,
    publicKey,
    client,
    balances,
    status,
    error,
    refresh,
    topUp,
    exportKey: () => exportBurner(),
    reset: () => {
      resetBurner();
      setBalances(null);
      setKeypair(loadOrCreateBurner());
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet outside WalletProvider");
  return v;
}

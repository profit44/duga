import { PublicKey } from "@solana/web3.js";

/** Duga runs on Solana DEVNET only. Nothing here has real value. */
export const CLUSTER = "devnet" as const;

export const DEVNET = {
  rpc: process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com",
  programId: new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"),
  // mock USDC (mUSDC) on devnet, 6 decimals. NOT the mainnet USDC mint.
  usdcMint: new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"),
  faucetUrl: "https://pm-amm-devnet.vercel.app/api/faucet",
};

/** Prefix for bet rooms created through Duga, so we can list them on-chain. */
export const ROOM_PREFIX = "Duga: ";

export const explorerTx = (sig: string) => `https://solscan.io/tx/${sig}?cluster=devnet`;
export const explorerAccount = (a: string) => `https://solscan.io/account/${a}?cluster=devnet`;

const fs = require("fs");
const { Connection, Keypair, PublicKey } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");
const LOCAL = process.env.DUGA_LOCAL === "1";
const RPC = LOCAL ? "http://127.0.0.1:8899" : "https://api.devnet.solana.com";
const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"); // devnet mUSDC
const DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
// Keypairs live OUTSIDE the repo. Override with DUGA_SECRETS.
const SECRETS = process.env.DUGA_SECRETS || "/workspace/solana-perps-hackathon/secrets";
const load = (f) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(f, "utf8"))));
async function clientFor(kp) {
  const conn = new Connection(RPC, "confirmed");
  if (!LOCAL && (await conn.getGenesisHash()) !== DEVNET_GENESIS) throw new Error("NOT DEVNET — abort");
  const provider = new AnchorProvider(conn, new Wallet(kp), { commitment: "confirmed" });
  return { conn, client: PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT) };
}
module.exports = { LOCAL, RPC, PROGRAM_ID, USDC_MINT, SECRETS, load, clientFor };

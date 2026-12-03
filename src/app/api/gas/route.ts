/**
 * Devnet gas drip for burner wallets.
 *
 * The pm-AMM faucet gives burners mUSDC, but its devnet-SOL reserve can run dry,
 * and a wallet with 0 SOL cannot pay transaction fees. This route sends a small
 * amount of DEVNET SOL (no real value) to a burner that has almost none.
 * Limits: devnet only (genesis check), only wallets under 0.004 SOL, max 3 drips
 * per IP per hour per server instance.
 */
import { NextResponse } from "next/server";
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { devnetConnection, loadSponsor } from "@/lib/server/sponsor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DRIP = 0.02 * LAMPORTS_PER_SOL;
const LOW = 0.004 * LAMPORTS_PER_SOL;
const hits = new Map<string, number[]>();

export async function POST(req: Request) {
  const sponsor = loadSponsor();
  if (!sponsor) return NextResponse.json({ ok: false, error: "gas sponsor not configured" }, { status: 503 });
  const ip = (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  if (recent.length >= 3) return NextResponse.json({ ok: false, error: "rate limited: try again later" }, { status: 429 });
  let wallet: PublicKey;
  try {
    wallet = new PublicKey(String((await req.json()).wallet));
  } catch {
    return NextResponse.json({ ok: false, error: "bad wallet" }, { status: 400 });
  }
  const conn = await devnetConnection();
  if (!conn) return NextResponse.json({ ok: false, error: "not devnet" }, { status: 503 });
  const bal = await conn.getBalance(wallet);
  if (bal >= LOW) return NextResponse.json({ ok: true, sent: 0, note: "balance already sufficient" });
  if ((await conn.getBalance(sponsor.publicKey)) < DRIP + 10_000)
    return NextResponse.json({ ok: false, error: "Duga's devnet gas sponsor is out of devnet SOL right now. Try again later." }, { status: 503 });
  recent.push(now);
  hits.set(ip, recent);
  try {
    const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: sponsor.publicKey, toPubkey: wallet, lamports: DRIP }));
    const sig = await sendAndConfirmTransaction(conn, tx, [sponsor], { commitment: "confirmed" });
    return NextResponse.json({ ok: true, sent: DRIP / LAMPORTS_PER_SOL, signature: sig });
  } catch (e) {
    return NextResponse.json({ ok: false, error: `gas transfer failed: ${e instanceof Error ? e.message : String(e)}` }, { status: 502 });
  }
}

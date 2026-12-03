/**
 * Devnet gas sponsor for room hosts.
 *
 * Launching a bet room into a pm-AMM market costs ~0.028 devnet SOL (rent for the
 * YES/NO mints and market accounts), more than a burner wallet receives from the
 * faucet. This route tops the host up with devnet SOL, but ONLY when:
 *   - the RPC is Solana devnet (checked by genesis hash), and
 *   - the bet vault exists, was created through Duga, is past its betting
 *     window, is launchable, not launched yet, and the caller's wallet is its host.
 * DEVNET ONLY. The sponsor key holds devnet SOL, which has no value.
 */
import { NextResponse } from "next/server";
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { PmAmmClient } from "@pm-amm/sdk";
import { DEVNET, ROOM_PREFIX } from "@/lib/config";
import { devnetConnection, loadSponsor } from "@/lib/server/sponsor";

const TARGET = 0.05 * LAMPORTS_PER_SOL;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const sponsor = loadSponsor();
  if (!sponsor) return NextResponse.json({ ok: false, error: "sponsor not configured" }, { status: 503 });
  let body: { vault?: string; wallet?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad json" }, { status: 400 });
  }
  let vault: PublicKey, wallet: PublicKey;
  try {
    vault = new PublicKey(String(body.vault));
    wallet = new PublicKey(String(body.wallet));
  } catch {
    return NextResponse.json({ ok: false, error: "bad address" }, { status: 400 });
  }
  const conn = await devnetConnection();
  if (!conn) return NextResponse.json({ ok: false, error: "not devnet" }, { status: 503 });
  const client = PmAmmClient.readOnly(conn, DEVNET.programId, DEVNET.usdcMint);
  const v = await client.fetchBetVault(vault).catch(() => null);
  if (!v) return NextResponse.json({ ok: false, error: "room not found" }, { status: 404 });
  const name = new TextDecoder().decode(Uint8Array.from((v.name as number[]).filter((b) => b !== 0)));
  const now = Math.floor(Date.now() / 1000);
  const y = v.yesTotal.toNumber();
  const n = v.noTotal.toNumber();
  const total = y + n;
  const launchable = total >= v.minTotal.toNumber() && y > 0 && n > 0 && (y * 10000) / total >= 100 && (y * 10000) / total <= 9900;
  const host = v.authority.equals(wallet) || v.resolver.equals(wallet);
  if (!name.startsWith(ROOM_PREFIX) || v.launched || now < v.commitEndTs.toNumber() || !launchable || !host) {
    return NextResponse.json({ ok: false, error: "room is not eligible for a launch top-up" }, { status: 403 });
  }
  const bal = await conn.getBalance(wallet);
  if (bal >= TARGET) return NextResponse.json({ ok: true, sent: 0, note: "balance already sufficient" });
  const lamports = TARGET - bal;
  if ((await conn.getBalance(sponsor.publicKey)) < lamports + 10_000)
    return NextResponse.json({ ok: false, error: "Duga's devnet gas sponsor is out of devnet SOL right now. Try again later." }, { status: 503 });
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: sponsor.publicKey, toPubkey: wallet, lamports }));
  try {
    const sig = await sendAndConfirmTransaction(conn, tx, [sponsor], { commitment: "confirmed" });
    return NextResponse.json({ ok: true, sent: lamports / LAMPORTS_PER_SOL, signature: sig });
  } catch (e) {
    return NextResponse.json({ ok: false, error: `sponsor transfer failed: ${e instanceof Error ? e.message : String(e)}` }, { status: 502 });
  }
}

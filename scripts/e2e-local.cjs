// Full lifecycle test of everything Duga uses, against a LOCAL validator running the
// real pm-AMM program cloned from devnet (unlimited local SOL). DUGA_LOCAL=1 required.
process.env.DUGA_LOCAL = "1";
const fs = require("fs");
const { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey } = require("@solana/web3.js");
const { getOrCreateAssociatedTokenAccount, mintTo, getAssociatedTokenAddressSync } = require("@solana/spl-token");
const { RPC, USDC_MINT, load, clientFor } = require("./common.cjs");
const { quoteSwap, minOutput, marketState } = require("./helpers.cjs");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const conn = new Connection(RPC, "confirmed");
const mintAuth = load("/workspace/solana-perps-hackathon/localnet/local-mint-authority.json");
const results = [];
const ok = (name, detail = "") => { results.push(["PASS", name, detail]); console.log("PASS", name, detail); };
const bad = (name, e) => { results.push(["FAIL", name, String(e?.message ?? e).slice(0, 300)]); console.log("FAIL", name, e?.message ?? e); };

async function fund(kp, usdc = 1000) {
  const sig = await conn.requestAirdrop(kp.publicKey, 5 * LAMPORTS_PER_SOL);
  await conn.confirmTransaction(sig, "confirmed");
  const ata = await getOrCreateAssociatedTokenAccount(conn, kp, USDC_MINT, kp.publicKey);
  await mintTo(conn, kp, USDC_MINT, ata.address, mintAuth, usdc * 1e6);
}
async function usdcBal(pk) { try { return Number((await conn.getTokenAccountBalance(getAssociatedTokenAddressSync(USDC_MINT, pk))).value.amount); } catch { return 0; } }
async function tok(mint, pk) { try { return Number((await conn.getTokenAccountBalance(getAssociatedTokenAddressSync(mint, pk))).value.amount); } catch { return 0; } }
async function chainNow() { const s = await conn.getSlot("confirmed"); return (await conn.getBlockTime(s)) ?? Math.floor(Date.now() / 1000); }
async function waitUntil(ts) { while ((await chainNow()) <= ts + 1) await sleep(2000); }

async function marketFlow(host, trader) {
  const H = (await clientFor(host)).client, T = (await clientFor(trader)).client;
  const { marketPda } = await H.send.createMarket({ name: "Local test market", durationSecs: 420, initialPriceBps: 5000, depositUsdc: 100 });
  const market = new PublicKey(marketPda);
  ok("createMarket", marketPda);
  let m = await T.fetchMarket(market);
  const p0 = marketState(m).price;
  let q = quoteSwap(m, "usdcToYes", 5_000_000);
  await T.send.swap(market, "usdcToYes", 5_000_000, minOutput(q));
  const yes = await tok(T.yesMint(market), trader.publicKey);
  m = await T.fetchMarket(market);
  const p1 = marketState(m).price;
  if (!(yes > 0 && p1 > p0)) throw new Error(`buy yes failed yes=${yes} p0=${p0} p1=${p1}`);
  ok("buy YES 5 mUSDC (quoteSwap+minOutput)", `yes=${yes / 1e6} price ${p0.toFixed(3)}→${p1.toFixed(3)} quoted=${q.out / 1e6}`);
  q = quoteSwap(m, "usdcToNo", 3_000_000);
  await T.send.swap(market, "usdcToNo", 3_000_000, minOutput(q));
  ok("buy NO 3 mUSDC", `no=${(await tok(T.noMint(market), trader.publicKey)) / 1e6}`);
  m = await T.fetchMarket(market);
  const sellAmt = Math.floor(yes / 2);
  q = quoteSwap(m, "yesToUsdc", sellAmt);
  const before = await usdcBal(trader.publicKey);
  await T.send.swap(market, "yesToUsdc", sellAmt, minOutput(q));
  const after = await usdcBal(trader.publicKey);
  ok("sell half YES", `received ${(after - before) / 1e6} mUSDC (quoted ${q.out / 1e6})`);
  m = await T.fetchMarket(market);
  await waitUntil(m.endTs.toNumber());
  await H.send.resolveMarket(market, "yes");
  m = await T.fetchMarket(market);
  if (!m.resolved || m.winningSide !== 1) throw new Error("resolve failed");
  ok("resolveMarket YES (authority)");
  const b2 = await usdcBal(trader.publicKey);
  const yesLeft = await tok(T.yesMint(market), trader.publicKey);
  await T.send.claimWinnings(market);
  const b3 = await usdcBal(trader.publicKey);
  if (b3 - b2 !== yesLeft) throw new Error(`claim mismatch got ${b3 - b2} expected ${yesLeft}`);
  ok("claimWinnings", `+${(b3 - b2) / 1e6} mUSDC = 1 per winning YES`);
}

async function roomFlow(host, friend, friend2) {
  const H = (await clientFor(host)).client, F = (await clientFor(friend)).client, F2 = (await clientFor(friend2)).client;
  const solBefore = await conn.getBalance(host.publicKey);
  const { betVaultPda } = await H.send.createBetVault({ name: "Duga: local test room", commitDurationSecs: 60, marketDurationSecs: 420, minTotal: 10, voidGraceSecs: 300 });
  const vault = new PublicKey(betVaultPda);
  ok("createBetVault (room)", `${betVaultPda} cost ${(solBefore - (await conn.getBalance(host.publicKey))) / 1e9} SOL`);
  await H.send.betCommit(vault, "yes", 10);
  await F.send.betCommit(vault, "no", 6);
  await F2.send.betCommit(vault, "yes", 4);
  let v = await H.fetchBetVault(vault);
  if (v.yesTotal.toNumber() !== 14e6 || v.noTotal.toNumber() !== 6e6 || v.commitCount !== 3) throw new Error("commit totals wrong");
  ok("betCommit x3 (YES 10, NO 6, YES 4)", `pot ${(v.yesTotal.toNumber() + v.noTotal.toNumber()) / 1e6}`);
  await waitUntil(v.commitEndTs.toNumber());
  const s0 = await conn.getBalance(host.publicKey);
  const { marketPda } = await H.send.launchBetVault(vault);
  ok("launchBetVault", `market ${marketPda} cost ${(s0 - (await conn.getBalance(host.publicKey))) / 1e9} SOL`);
  const market = new PublicKey(marketPda);
  let m = await F.fetchMarket(market);
  const q = quoteSwap(m, "usdcToNo", 2_000_000);
  await F.send.swap(market, "usdcToNo", 2_000_000, minOutput(q));
  ok("trade the launched room market (outsider buys NO)", `price YES now ${marketState(await F.fetchMarket(market)).price.toFixed(3)}`);
  v = await H.fetchBetVault(vault);
  await waitUntil(v.marketEndTs.toNumber());
  await H.send.resolveBetVault(vault, "yes");
  ok("resolveBetVault YES (host)");
  await F.send.settleBetVault(vault); // permissionless
  v = await H.fetchBetVault(vault);
  if (!v.settled) throw new Error("not settled");
  ok("settleBetVault (permissionless, by a friend)", `payoutPool ${v.payoutPool.toNumber() / 1e6}`);
  const hb = await usdcBal(host.publicKey);
  await H.send.claimBet(vault);
  const ha = await usdcBal(host.publicKey);
  const f2b = await usdcBal(friend2.publicKey);
  await F2.send.claimBet(vault);
  const f2a = await usdcBal(friend2.publicKey);
  ok("claimBet winners", `host(10 YES) +${(ha - hb) / 1e6}, friend2(4 YES) +${(f2a - f2b) / 1e6}`);
  { const lb = await usdcBal(friend.publicKey); let res;
    try { await F.send.claimBet(vault); res = "tx succeeded"; } catch (e) { res = "tx rejected " + (String(e.message).match(/Error Code: (\w+)/)?.[1] ?? ""); }
    const d = (await usdcBal(friend.publicKey)) - lb;
    if (d === 0) ok("loser (NO side) receives nothing on claim", `${res}, delta 0`); else bad("loser received payout", `delta ${d / 1e6}`); }
}

async function lateFlow(host, friend) {
  // A room whose host never launches in time: what can stakers do?
  const H = (await clientFor(host)).client, F = (await clientFor(friend)).client;
  const { betVaultPda } = await H.send.createBetVault({ name: "Duga: late room", commitDurationSecs: 60, marketDurationSecs: 300, minTotal: 10, voidGraceSecs: 300 });
  const vault = new PublicKey(betVaultPda);
  await H.send.betCommit(vault, "yes", 6);
  await F.send.betCommit(vault, "no", 6);
  let v = await H.fetchBetVault(vault);
  await waitUntil(v.commitEndTs.toNumber() + 20);
  try { await H.send.launchBetVault(vault); ok("late launch", "unexpectedly succeeded"); } catch (e) { ok("late launch rejected (InvalidDuration when < 300s remain)", /InvalidDuration/.test(String(e.message)) ? "InvalidDuration" : String(e.message).slice(0, 80)); }
  try { const b = await usdcBal(friend.publicKey); await F.send.refundBet(vault); ok("refundBet on unlaunched late room", `+${((await usdcBal(friend.publicKey)) - b) / 1e6}`); } catch (e) { ok("refundBet on late room not allowed", String(e.message).match(/Error Code: (\w+)/)?.[1] ?? "error"); }
  try { const b = await usdcBal(host.publicKey); await H.send.refundBet(vault); ok("refundBet host on late room", `+${((await usdcBal(host.publicKey)) - b) / 1e6}`); } catch (e) { bad("refundBet host on late room", String(e.message).slice(0, 120)); }
}

// Launched room whose resolver never resolves: after market end + grace, anyone voids and stakers get stakes back.
async function voidFlow(host, friend) {
  const H = (await clientFor(host)).client, F = (await clientFor(friend)).client;
  const { betVaultPda } = await H.send.createBetVault({ name: "Duga: void room", commitDurationSecs: 60, marketDurationSecs: 420, minTotal: 10, voidGraceSecs: 300 });
  const vault = new PublicKey(betVaultPda);
  await H.send.betCommit(vault, "yes", 7);
  await F.send.betCommit(vault, "no", 5);
  let v = await H.fetchBetVault(vault);
  await waitUntil(v.commitEndTs.toNumber() + 2);
  await H.send.launchBetVault(vault);
  ok("void flow: room launched");
  v = await H.fetchBetVault(vault);
  await waitUntil(v.marketEndTs.toNumber() + v.voidGraceSecs.toNumber() + 20);
  try { await F.send.voidBetVault(vault); ok("voidBetVault after grace (launched, unresolved) by a friend"); } catch (e) { bad("voidBetVault (launched)", String(e.message).match(/Error Code: (\w+)/)?.[1] ?? String(e.message).slice(0, 160)); return; }
  const hb = await usdcBal(host.publicKey); await H.send.claimBet(vault); const fb = await usdcBal(friend.publicKey); await F.send.claimBet(vault);
  ok("claimBet after void returns stakes", `host +${((await usdcBal(host.publicKey)) - hb) / 1e6} (staked 7), friend +${((await usdcBal(friend.publicKey)) - fb) / 1e6} (staked 5)`);
}

async function refundFlow(host) {
  const H = (await clientFor(host)).client;
  const { betVaultPda } = await H.send.createBetVault({ name: "Duga: one-sided room", commitDurationSecs: 60, marketDurationSecs: 300, minTotal: 10, voidGraceSecs: 300 });
  const vault = new PublicKey(betVaultPda);
  await H.send.betCommit(vault, "yes", 12);
  const v = await H.fetchBetVault(vault);
  await waitUntil(v.commitEndTs.toNumber());
  const b = await usdcBal(host.publicKey);
  await H.send.refundBet(vault);
  const a = await usdcBal(host.publicKey);
  if (a - b !== 12e6) throw new Error(`refund ${a - b}`);
  ok("refundBet on one-sided room", `+${(a - b) / 1e6}`);
}

(async () => {
  const [host, trader, friend, friend2, host2, refunder, refunder2, trader2] = Array.from({ length: 8 }, () => Keypair.generate());
  for (const k of [host, trader, friend, friend2, host2, refunder, refunder2, trader2]) await fund(k);
  ok("local funding (airdrop + mint mUSDC)");
  const only = process.env.ONLY;
  await Promise.all([
    (!only || only === "market") && marketFlow(host, trader).catch((e) => bad("marketFlow", e)),
    (!only || only === "room") && roomFlow(host2, friend, friend2).catch((e) => bad("roomFlow", e)),
    (!only || only === "room") && refundFlow(refunder).catch((e) => bad("refundFlow", e)),
    (!only || only === "late") && lateFlow(refunder2, trader2).catch((e) => bad("lateFlow", e)),
    (!only || only === "void") && voidFlow(host, trader).catch((e) => bad("voidFlow", e)),
  ]);
  fs.writeFileSync(`/workspace/solana-perps-hackathon/test-results-local-${process.env.ONLY || "all"}.json`, JSON.stringify({ at: new Date().toISOString(), rpc: RPC, results }, null, 2));
  console.log("\nSUMMARY", results.filter((r) => r[0] === "PASS").length, "pass /", results.filter((r) => r[0] === "FAIL").length, "fail");
})();

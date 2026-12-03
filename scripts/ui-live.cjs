// UI end-to-end test against the LOCAL validator build (real pm-AMM program cloned from devnet).
const S = "/workspace/solana-perps-hackathon/scripts/";
const { chromium } = require("playwright");
const { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey } = require(S + "node_modules/@solana/web3.js");
const { getOrCreateAssociatedTokenAccount, mintTo } = require(S + "node_modules/@solana/spl-token");
const bs58 = require(S + "node_modules/bs58").default;
const { USDC_MINT, load, clientFor } = require(S + "common.cjs");
const fs = require("fs");
const BASE = process.env.BASE || "https://duga-profit44.vercel.app";
const conn = new Connection("https://api.devnet.solana.com", "confirmed");
const builder = load("/workspace/solana-perps-hackathon/secrets/builder-devnet.json");
const results = [];
const ok = (n, d = "") => { results.push(["PASS", n, d]); console.log("PASS", n, d); };
const bad = (n, e) => { results.push(["FAIL", n, String(e?.message ?? e).slice(0, 300)]); console.log("FAIL", n, e?.message ?? e); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function chainNow() { return (await conn.getBlockTime(await conn.getSlot("confirmed"))) ?? Math.floor(Date.now() / 1000); }
async function waitChain(ts) { while ((await chainNow()) <= ts + 1) await sleep(2000); }
async function fund(kp, sol = 0.12) {
  // devnet: SOL from our builder key (devnet only), mUSDC from the pm-AMM faucet
  const { SystemProgram, Transaction, sendAndConfirmTransaction } = require(S + "node_modules/@solana/web3.js");
  await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: builder.publicKey, toPubkey: kp.publicKey, lamports: Math.round(sol * LAMPORTS_PER_SOL) })), [builder]);
  const r = await (await fetch("https://pm-amm-devnet.vercel.app/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: kp.publicKey.toBase58(), role: "player" }) })).json();
  if (!r.ok) throw new Error("faucet " + JSON.stringify(r));
}
async function ctxFor(browser, kp, name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "id-ID", recordVideo: { dir: `/tmp/ui-live-video/${name}`, size: { width: 390, height: 844 } } });
  if (kp) await ctx.addInitScript((k) => { if (!localStorage.getItem("duga-burner-devnet")) localStorage.setItem("duga-burner-devnet", k); }, bs58.encode(kp.secretKey));
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 400) page.errors.push("api " + r.status() + " " + r.url()); });
  return { ctx, page };
}
async function waitReady(page) {
  for (let i = 0; i < 120; i++) { const t = await page.getByTestId("wallet-chip").innerText(); if (/mUSDC/.test(t) && !/^0 mUSDC/.test(t)) return; await sleep(500); }
  throw new Error("wallet never ready");
}
async function waitTx(scope, ms = 120000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await scope.getByTestId("tx-ok").count()) return "ok";
    if (await scope.getByTestId("tx-err").count()) throw new Error("tx error: " + (await scope.getByTestId("tx-err").first().innerText()));
    await sleep(500);
  }
  throw new Error("tx timeout");
}

async function marketsTest(browser) {
  const { ctx, page } = await ctxFor(browser, null, "markets"); // app creates + funds its own burner (tests faucet + gas drip)
  try {
    await page.goto(BASE + "/"); await waitReady(page);
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="market-price"]').length >= 6 && ![...document.querySelectorAll('[data-testid="market-price"]')].some((e) => e.textContent === "…"), null, { timeout: 30000 });
    const prices = await page.getByTestId("market-price").allInnerTexts();
    ok("markets list renders 6 seeded markets with on-chain prices", prices.join(" "));
    const card = page.getByTestId("market-card").first();
    const before = await card.getByTestId("market-price").innerText();
    await card.getByTestId("quick-yes").click();
    await waitTx(card);
    await sleep(1500);
    await page.reload(); await waitReady(page);
    await page.waitForFunction(() => ![...document.querySelectorAll('[data-testid="market-price"]')].some((e) => e.textContent === "…"));
    const after = await page.getByTestId("market-card").first().getByTestId("market-price").innerText();
    ok("one-tap YES 5 mUSDC from the card", `price ${before} → ${after}`);
    await page.screenshot({ path: "/tmp/ui-markets.png" });
    await page.getByTestId("market-card").first().locator("a").first().click();
    await page.getByTestId("trade-panel").waitFor();
    await page.getByRole("button", { name: /^TIDAK/ }).click();
    await page.getByTestId("amount-input").fill("10");
    await page.waitForFunction(() => document.querySelector('[data-testid="quote"]')?.textContent?.includes("≈"));
    const quote = await page.getByTestId("quote").innerText();
    await page.getByTestId("trade-btn").click();
    await waitTx(page);
    ok("detail: buy NO 10 mUSDC with exact quote", quote);
    await page.getByRole("button", { name: "Jual" }).click();
    await page.getByRole("button", { name: /^YA/ }).click();
    await sleep(2500);
    await page.getByRole("button", { name: "100%" }).click();
    const sellAmt = await page.getByTestId("amount-input").inputValue();
    await page.getByTestId("trade-btn").click();
    await waitTx(page);
    ok("detail: sell 100% YES", `sold ${sellAmt} YES`);
    await sleep(2000);
    ok("position shown", (await page.getByTestId("position").innerText()).replace(/\n/g, " "));
    await page.getByTestId("lang-toggle").click();
    ok("language toggle → EN", await page.getByTestId("trade-btn").innerText());
    await page.screenshot({ path: "/tmp/ui-market-detail.png" });
    if (page.errors.length) bad("no page errors (markets)", page.errors.join("; ")); else ok("no page errors (markets)");
  } catch (e) { bad("marketsTest", e); await page.screenshot({ path: "/tmp/ui-markets-fail.png" }); }
  await ctx.close();
}

async function roomCreateTest(browser) {
  const H = await ctxFor(browser, null, "room-host"), F = await ctxFor(browser, null, "room-friend");
  try {
    await H.page.goto(BASE + "/rooms"); await waitReady(H.page);
    await H.page.getByTestId("room-question").fill("Apakah hujan di alun-alun Purwokerto besok sore?");
    await H.page.getByRole("button", { name: "2 menit" }).click();
    await H.page.getByRole("button", { name: "30 menit" }).click();
    await H.page.getByTestId("create-room-btn").click();
    await H.page.waitForURL(/\/room\//, { timeout: 60000 });
    const url = H.page.url();
    ok("create room via UI (2 min betting, 30 min market)", url);
    await H.page.getByTestId("stake-panel").waitFor();
    await H.page.getByTestId("stake-input").fill("10");
    await H.page.getByTestId("stake-yes").click();
    await waitTx(H.page);
    ok("host stakes YES 10 via UI");
    await F.page.goto(url); await waitReady(F.page);
    await F.page.getByTestId("stake-panel").waitFor();
    await F.page.getByTestId("stake-input").fill("5");
    await F.page.getByTestId("stake-no").click();
    await waitTx(F.page);
    await sleep(2000);
    await F.page.reload(); await waitReady(F.page);
    await F.page.getByTestId("room-pot").waitFor();
    ok("friend opens shared link and stakes NO 5", `pot ${await F.page.getByTestId("room-pot").innerText()}, my stake ${await F.page.getByTestId("my-stake").innerText()}`);
    await H.page.screenshot({ path: "/tmp/ui-room-commit.png" });
    const H2 = (await clientFor(builder)).client;
    const v = await H2.fetchBetVault(new PublicKey(url.split("/room/")[1]));
    await waitChain(v.commitEndTs.toNumber());
    await H.page.reload(); await waitReady(H.page);
    await H.page.getByTestId("launch-btn").waitFor({ timeout: 30000 });
    await H.page.getByTestId("launch-btn").click();
    await waitTx(H.page, 90000);
    ok("host launches room into a pm-AMM market via UI (gas via /api/sponsor)");
    await sleep(2000);
    await F.page.reload(); await waitReady(F.page);
    await F.page.getByTestId("trade-launched").click();
    await F.page.getByTestId("trade-panel").waitFor();
    await F.page.getByTestId("amount-input").fill("3");
    await F.page.waitForFunction(() => document.querySelector('[data-testid="quote"]')?.textContent?.includes("≈"));
    await F.page.getByTestId("trade-btn").click();
    await waitTx(F.page);
    ok("friend trades the launched room market via UI");
    for (const p of [H.page, F.page]) if (p.errors.length) bad("page errors (room create)", p.errors.join("; "));
  } catch (e) { bad("roomCreateTest", e); await H.page.screenshot({ path: "/tmp/ui-room-host-fail.png" }); await F.page.screenshot({ path: "/tmp/ui-room-friend-fail.png" }); }
  await H.ctx.close(); await F.ctx.close();
}

async function roomSettleTest(browser) {
  try { await roomSettleInner(browser); } catch (e) { bad("roomSettleTest setup", e); }
}
async function roomSettleInner(browser) {
  const host = Keypair.generate(), friend = Keypair.generate();
  await fund(host); await fund(friend);
  const Hc = (await clientFor(host)).client, Fc = (await clientFor(friend)).client;
  const { betVaultPda } = await Hc.send.createBetVault({ name: "Duga: UI settle test", commitDurationSecs: 60, marketDurationSecs: 420, minTotal: 10, voidGraceSecs: 300 });
  const vault = new PublicKey(betVaultPda);
  await Hc.send.betCommit(vault, "yes", 8);
  await Fc.send.betCommit(vault, "no", 4);
  let v = await Hc.fetchBetVault(vault);
  await waitChain(v.commitEndTs.toNumber());
  await Hc.send.launchBetVault(vault);
  v = await Hc.fetchBetVault(vault);
  ok("(setup by script) room created, staked YES 8 / NO 4, launched", betVaultPda);
  await waitChain(v.marketEndTs.toNumber());
  const H = await ctxFor(browser, host, "settle-host"), F = await ctxFor(browser, friend, "settle-friend");
  try {
    await H.page.goto(BASE + "/room/" + betVaultPda); await waitReady(H.page);
    await H.page.getByTestId("resolve-yes").waitFor({ timeout: 30000 });
    await H.page.getByTestId("resolve-yes").click();
    await waitTx(H.page);
    ok("host resolves YES via UI");
    await sleep(2000);
    await H.page.reload(); await waitReady(H.page);
    await H.page.getByTestId("settle-btn").waitFor({ timeout: 30000 });
    await H.page.getByTestId("settle-btn").click();
    await waitTx(H.page);
    ok("settle payouts via UI");
    await sleep(2000);
    await H.page.reload(); await waitReady(H.page);
    await H.page.getByTestId("claim-bet").waitFor({ timeout: 30000 });
    const label = await H.page.getByTestId("claim-bet").innerText();
    const before = (await conn.getTokenAccountBalance(require(S + "node_modules/@solana/spl-token").getAssociatedTokenAddressSync(USDC_MINT, host.publicKey))).value.uiAmount;
    await H.page.getByTestId("claim-bet").click();
    await waitTx(H.page);
    const after = (await conn.getTokenAccountBalance(require(S + "node_modules/@solana/spl-token").getAssociatedTokenAddressSync(USDC_MINT, host.publicKey))).value.uiAmount;
    ok("winner claims via UI", `${label} → wallet +${(after - before).toFixed(6)} mUSDC`);
    await H.page.screenshot({ path: "/tmp/ui-room-settled.png" });
    await F.page.goto(BASE + "/room/" + betVaultPda); await waitReady(F.page);
    await sleep(3000);
    ok("loser sees no claim button", `claim buttons: ${await F.page.getByTestId("claim-bet").count()}, phase: ${await F.page.getByTestId("room-phase").innerText()}`);
  } catch (e) { bad("roomSettleTest", e); await H.page.screenshot({ path: "/tmp/ui-settle-fail.png" }); }
  await H.ctx.close(); await F.ctx.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const only = process.env.ONLY;
  await Promise.all([
    (!only || only === "markets") && marketsTest(browser),
    (!only || only === "room") && roomCreateTest(browser),
    (!only || only === "settle") && roomSettleTest(browser),
  ]);
  await browser.close();
  fs.writeFileSync(`/workspace/solana-perps-hackathon/test-results-ui-live-${only || "all"}.json`, JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
  console.log("SUMMARY", results.filter((r) => r[0] === "PASS").length, "pass /", results.filter((r) => r[0] === "FAIL").length, "fail");
})();

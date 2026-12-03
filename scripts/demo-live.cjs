// Headless demo recording of Duga (local validator running the real pm-AMM program cloned from devnet).
const S = "/workspace/solana-perps-hackathon/scripts/";
const { chromium } = require("playwright");
const { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey } = require(S + "node_modules/@solana/web3.js");
const { getOrCreateAssociatedTokenAccount, mintTo } = require(S + "node_modules/@solana/spl-token");
const bs58 = require(S + "node_modules/bs58").default;
const { USDC_MINT, load, clientFor } = require(S + "common.cjs");
const BASE = "https://duga-profit44.vercel.app";
const OUT = "/workspace/solana-perps-hackathon/submission/video-raw-live";
const SETTLED = process.env.SETTLED_ROOM; // a room settled earlier in testing
const conn = new Connection("https://api.devnet.solana.com", "confirmed");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function chainNow() { return (await conn.getBlockTime(await conn.getSlot("confirmed"))) ?? Math.floor(Date.now() / 1000); }
let browser;
const states = {};
async function seg(role, name) {
  const ctx = await browser.newContext({ ...(states[role] ? { storageState: states[role] } : {}), viewport: { width: 390, height: 844 }, locale: "id-ID", deviceScaleFactor: 2, recordVideo: { dir: `${OUT}/${name}`, size: { width: 390, height: 844 } } });
  await ctx.addInitScript((k) => {
    window.addEventListener("DOMContentLoaded", () => {
      const d = document.createElement("div"); d.id = "demo-cap";
      d.style.cssText = "position:fixed;left:8px;right:8px;bottom:14px;z-index:99999;background:rgba(0,0,0,.82);color:#fff;font:600 15px/1.35 system-ui;padding:10px 12px;border-radius:12px;pointer-events:none;text-align:center";
      d.textContent = sessionStorage.getItem("cap") || ""; d.style.display = d.textContent ? "block" : "none";
      document.body.appendChild(d);
    });
  }, null);
  const origClose = ctx.close.bind(ctx);
  ctx.close = async () => { states[role] = await ctx.storageState(); await origClose(); };
  const page = await ctx.newPage();
  page.cap = async (t) => { await page.evaluate((t) => { sessionStorage.setItem("cap", t); const d = document.getElementById("demo-cap"); if (d) { d.textContent = t; d.style.display = t ? "block" : "none"; } }, t).catch(() => {}); };
  return { ctx, page };
}
async function ready(page) { for (let i = 0; i < 120; i++) { const t = await page.getByTestId("wallet-chip").innerText(); if (/mUSDC/.test(t) && !/^0 mUSDC/.test(t)) return; await sleep(500); } }
async function tx(scope) { for (let i = 0; i < 240; i++) { if (await scope.getByTestId("tx-ok").count()) return; if (await scope.getByTestId("tx-err").count()) throw new Error(await scope.getByTestId("tx-err").first().innerText()); await sleep(500); } throw new Error("tx timeout"); }
(async () => {
  browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const host = "host", friend = "friend";
  // 1. Markets
  let { ctx, page } = await seg(host, "1-markets");
  await page.goto(BASE + "/"); await ready(page);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="market-price"]').length >= 6 && ![...document.querySelectorAll('[data-testid="market-price"]')].some((e) => e.textContent === "…"));
  await page.cap("Duga: prediction markets in Bahasa Indonesia. Burner wallet, no install."); await sleep(3500);
  await page.getByTestId("wallet-chip").click(); await sleep(2500); await page.getByTestId("wallet-chip").click();
  await page.cap("One tap: YES 5 mUSDC, priced by the pm-AMM on Solana"); await sleep(1500);
  const card = page.getByTestId("market-card").first();
  await card.getByTestId("quick-yes").click(); await tx(card); await sleep(2500);
  await page.cap("Each market has a written resolution rule"); 
  await card.locator("a").first().click(); await page.getByTestId("trade-panel").waitFor(); await sleep(2500);
  await page.getByRole("button", { name: /^TIDAK/ }).click();
  await page.getByTestId("amount-input").fill("10");
  await page.waitForFunction(() => document.querySelector('[data-testid="quote"]')?.textContent?.includes("≈"));
  await page.cap("Exact quote before you trade: tokens out, 2% fee, 1% slippage guard"); await sleep(3000);
  await page.getByTestId("trade-btn").click(); await tx(page); await sleep(2500);
  await page.mouse.wheel(0, 500); await sleep(2500);
  await page.cap("Switch ID ↔ EN anytime"); await page.getByTestId("lang-toggle").click(); await sleep(2500); await page.getByTestId("lang-toggle").click(); await sleep(1000);
  await ctx.close();
  // 2. Host creates a room
  ({ ctx, page } = await seg(host, "2-room-create"));
  await page.goto(BASE + "/rooms"); await ready(page);
  await page.cap("Bet rooms: a friends' bet as a link for your WhatsApp group"); await sleep(2500);
  await page.getByTestId("room-question").pressSequentially("Hujan di alun-alun Purwokerto besok sore?", { delay: 35 });
  await page.getByRole("button", { name: "2 menit" }).click();
  await page.getByRole("button", { name: "30 menit" }).click(); await sleep(1200);
  await page.getByTestId("create-room-btn").click();
  await page.waitForURL(/\/room\//, { timeout: 60000 });
  const url = page.url();
  await page.getByTestId("stake-panel").waitFor();
  await page.cap("Host stakes YES 10 mUSDC: the stake is held on-chain, not on trust"); await sleep(1500);
  await page.getByTestId("stake-input").fill("10"); await page.getByTestId("stake-yes").click(); await tx(page); await sleep(2500);
  await page.mouse.wheel(0, 600); await page.cap("Share to WhatsApp or copy the link"); await sleep(3000);
  await ctx.close();
  // 3. Friend joins
  ({ ctx, page } = await seg(friend, "3-friend"));
  await page.goto(url); await ready(page); await page.getByTestId("stake-panel").waitFor();
  await page.cap("A friend opens the link and stakes NO 5"); await sleep(2000);
  await page.getByTestId("stake-input").fill("5"); await page.getByTestId("stake-no").click(); await tx(page); await sleep(2000);
  await page.reload(); await ready(page); await page.getByTestId("room-pot").waitFor(); await sleep(3000);
  await ctx.close();
  // wait for the betting window (not recorded)
  const v = await (await clientFor(load("/workspace/solana-perps-hackathon/secrets/builder-devnet.json"))).client.fetchBetVault(new PublicKey(url.split("/room/")[1]));
  while ((await chainNow()) <= v.commitEndTs.toNumber() + 2) await sleep(2000);
  // 4. Launch + trade
  ({ ctx, page } = await seg(host, "4-launch"));
  await page.goto(url); await ready(page);
  await page.cap("Betting closed. The stakes set the odds, and the room launches into a public pm-AMM market"); 
  await page.getByTestId("launch-btn").waitFor({ timeout: 30000 }); await sleep(2500);
  await page.getByTestId("launch-btn").click(); await tx(page); await sleep(3000);
  await page.reload(); await ready(page);
  await page.getByTestId("trade-launched").click(); await page.getByTestId("trade-panel").waitFor();
  await page.cap("Anyone can now trade the room's market"); await sleep(3500);
  await ctx.close();
  // 5. A settled room (from earlier testing)
  if (SETTLED) {
    ({ ctx, page } = await seg("anon", "5-settled"));
    await page.goto(BASE + "/room/" + SETTLED); await page.getByTestId("room-phase").waitFor(); 
    await page.cap("After resolution: anyone settles, winners claim on-chain"); await sleep(4500);
    await ctx.close();
  }
  await browser.close();
  console.log("done", url);
})().catch((e) => { console.error("DEMO FAIL", e); process.exit(1); });

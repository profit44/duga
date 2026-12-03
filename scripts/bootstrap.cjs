// Devnet bootstrap: waits for the builder key to hold a little devnet SOL (from a human faucet request),
// then mines more devnet SOL with devnet-pow, seeds Duga's markets/room, and keeps the sponsor key topped up.
// DEVNET ONLY (genesis checked). Secrets stay in ../secrets. Logs to ../bootstrap.log.
const { spawnSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const { Connection, SystemProgram, Transaction, sendAndConfirmTransaction, LAMPORTS_PER_SOL } = require("@solana/web3.js");
const { SECRETS, load } = require("./common.cjs");
const RPC = "https://api.devnet.solana.com";
const GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
const BUILDER = path.join(SECRETS, "builder-devnet.json");
const builder = load(BUILDER);
const sponsor = load(path.join(SECRETS, "sponsor-devnet.json")).publicKey;
const STATE = path.join(__dirname, "seed-state.json");
const log = (...a) => console.log(new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }), "WIB", ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const conn = new Connection(RPC, "confirmed");
const bal = async (pk) => (await conn.getBalance(pk)) / LAMPORTS_PER_SOL;
function mine(targetSol) {
  log("mining to", targetSol, "SOL");
  const r = spawnSync(process.env.HOME + "/.cargo/bin/devnet-pow",
    ["mine", "-k", BUILDER, "-u", "dev", "-d", "3", "--reward", "0.02", "--no-infer", "-t", String(Math.round(targetSol * 1e9))],
    { encoding: "utf8", timeout: 45 * 60 * 1000 });
  log("devnet-pow exit", r.status, (r.stdout || "").split("\n").slice(-3).join(" | "), (r.stderr || "").slice(-300));
}
(async () => {
  if ((await conn.getGenesisHash()) !== GENESIS) throw new Error("NOT DEVNET");
  log("builder", builder.publicKey.toBase58(), "sponsor", sponsor.toBase58());
  for (;;) {
    try {
      const b = await bal(builder.publicKey);
      if (b < 0.003) { log("waiting for devnet SOL on builder; balance", b); await sleep(120000); continue; }
      const seeded = fs.existsSync(STATE) && JSON.parse(fs.readFileSync(STATE, "utf8")).done;
      if (!seeded) {
        if (b < 0.5) { mine(0.6); continue; }
        log("seeding devnet…");
        const r = spawnSync("node", [path.join(__dirname, "seed.cjs")], { encoding: "utf8", env: { ...process.env, SEED_STATE: STATE } });
        log("seed exit", r.status, (r.stdout || "").slice(-800), (r.stderr || "").slice(-800));
        await sleep(10000); continue;
      }
      const s = await bal(sponsor);
      if (s < 0.15) {
        if (b < 0.35) { mine(0.6); continue; }
        const lamports = Math.round(0.3 * LAMPORTS_PER_SOL);
        const sig = await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: builder.publicKey, toPubkey: sponsor, lamports })), [builder]);
        log("funded sponsor 0.3 SOL", sig);
        continue;
      }
      log("ok: builder", b, "sponsor", s); await sleep(600000);
    } catch (e) { log("error", e.message); await sleep(60000); }
  }
})();

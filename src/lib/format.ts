import type { Lang } from "./i18n";

export const decodeName = (bytes: number[]) =>
  new TextDecoder().decode(Uint8Array.from(bytes.filter((b) => b !== 0))).trim();

export const pct = (p: number) => `${(p * 100).toFixed(p > 0.995 || p < 0.005 ? 1 : 0)}%`;

export const usdc = (raw: number) =>
  (raw / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function timeLeft(secs: number, lang: Lang) {
  if (secs <= 0) return lang === "id" ? "0 dtk" : "0s";
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  const u = lang === "id" ? { d: "h", h: "j", m: "m", s: "dtk" } : { d: "d", h: "h", m: "m", s: "s" };
  if (d > 0) return `${d}${u.d} ${h}${u.h}`;
  if (h > 0) return `${h}${u.h} ${m}${u.m}`;
  if (m > 0) return `${m}${u.m} ${s}${u.s}`;
  return `${s}${u.s}`;
}

export function shortKey(k: string) {
  return `${k.slice(0, 4)}…${k.slice(-4)}`;
}

export function errMsg(e: unknown): string {
  const anyE = e as { message?: string; logs?: string[] };
  const m = anyE?.message ?? String(e);
  return m.length > 220 ? m.slice(0, 220) + "…" : m;
}

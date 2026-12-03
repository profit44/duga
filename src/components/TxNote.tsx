"use client";
import { explorerTx } from "@/lib/config";
import { useI18n } from "@/lib/i18n";

export type TxState = { kind: "idle" } | { kind: "sending" } | { kind: "ok"; sig: string } | { kind: "err"; msg: string };

export default function TxNote({ s }: { s: TxState }) {
  const { t } = useI18n();
  if (s.kind === "idle") return null;
  if (s.kind === "sending") return <p className="mt-2 text-xs text-amber-300" data-testid="tx-sending">{t("sending")}</p>;
  if (s.kind === "ok")
    return (
      <p className="mt-2 text-xs text-emerald-300" data-testid="tx-ok">
        {t("done")}{" "}
        <a className="underline" href={explorerTx(s.sig)} target="_blank" rel="noreferrer">
          {t("viewTx")} ↗
        </a>
      </p>
    );
  return <p className="mt-2 break-words text-xs text-red-300" data-testid="tx-err">{s.msg}</p>;
}

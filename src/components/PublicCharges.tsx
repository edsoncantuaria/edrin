"use client";
import { useState } from "react";
import { Copy, Download, ExternalLink } from "@/components/Icon";
import { tu } from "@/lib/i18n-ui";
import { formatMoney } from "@/lib/money";
import type { ChargeView } from "@/lib/service/charges";
import type { Locale } from "@/lib/types";

export function PublicCharges({ token, charges, locale }: { token: string; charges: ChargeView[]; locale: Locale }) {
  const u = tu(locale);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const visible = charges.filter((c) => c.status !== "cancelado");
  if (visible.length === 0) return null;

  async function copy(c: ChargeView) {
    await navigator.clipboard?.writeText(c.digitableLine).catch(() => {});
    setCopiedId(c.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <section className="card stack" aria-labelledby="pub-charges" style={{ gap: 12 }}>
      <h2 id="pub-charges">{u.chargePublicTitle}</h2>
      <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0, gap: 10 }}>
        {visible.map((c) => (
          <li key={c.id} className="stack" style={{ gap: 8, padding: 12, border: "1px solid var(--fio)", borderRadius: "var(--r-controle)" }}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span>
                <b>{u.chargeInstallment(c.installmentNo, c.installmentTotal)}</b> · <span className="num">{formatMoney(c.amountCents, locale, c.currency)}</span>
              </span>
              <span className="hint num">
                {u[`chargeStatus_${c.status}` as const]} · {c.status === "pago" && c.paidAt ? `${u.chargePaidAt} ${c.paidAt}` : `${u.chargeDue} ${c.dueDate}`}
              </span>
            </div>
            {c.digitableLine && (
              <div className="linkbox" style={{ gap: 8 }}>
                <div className="stack" style={{ gap: 2, minWidth: 0, flex: 1 }}>
                  {c.bankName && <span className="hint" style={{ fontSize: 12 }}>{c.bankName}</span>}
                  <code className="num" style={{ fontSize: 12, overflowWrap: "anywhere" }}>{c.digitableLineFormatted}</code>
                </div>
                <button type="button" className="btn btn-sm" onClick={() => copy(c)}>
                  <Copy aria-hidden="true" />{copiedId === c.id ? u.chargeLineCopied : u.chargeCopyLine}
                </button>
              </div>
            )}
            {(c.hasPdf || c.boletoUrl) && (
              <div className="row" style={{ gap: 8 }}>
                {c.hasPdf && (
                  <a className="btn btn-sm" href={`/api/p/${token}/charges/${c.id}/pdf`}>
                    <Download aria-hidden="true" />{u.chargeDownloadPdf}
                  </a>
                )}
                {c.boletoUrl && (
                  <a className="btn btn-sm" href={c.boletoUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink aria-hidden="true" />{u.chargeOpenUrl}
                  </a>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

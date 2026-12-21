"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Ban, Check, Clock, Copy, Download, ExternalLink, FileUp, Printer, Receipt, RefreshCw, type LucideIcon } from "lucide-react";
import { api, ApiError } from "@/lib/client";
import { errMessage, tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { formatMoney } from "@/lib/money";
import type { ChargeView } from "@/lib/service/charges";
import { ConfirmDialog } from "./ConfirmDialog";
import { DateField } from "./Inputs";
import { Modal } from "./Modal";
import type { Locale } from "@/lib/types";

/** Cobrança no mesmo sistema da proposta: aberto em revisão, pago em tinta, vencido em vermelho cheio, cancelado hachurado e riscado. */
const statusIcon: Record<ChargeView["status"], LucideIcon> = { aberto: Clock, pago: Check, vencido: AlertTriangle, cancelado: Ban };

export function ChargesPanel({
  charges: initial,
  locale,
  providerReady,
  meta,
}: {
  charges: ChargeView[];
  locale: Locale;
  providerReady: boolean;
  meta?: { proposalNumber: number; proposalTitle: string; clientName: string; issuerName: string };
}) {
  const t = tr(locale);
  const u = tu(locale);
  const en = locale === "en";
  const router = useRouter();
  const [list, setList] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [lineInput, setLineInput] = useState("");
  const [dueInput, setDueInput] = useState("");
  const [paidDate, setPaidDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payingId, setPayingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [canceling, setCanceling] = useState<ChargeView | null>(null);
  const [receipt, setReceipt] = useState<ChargeView | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  if (list.length === 0) return null;

  const currency = list[0].currency || "BRL";
  const received = list.filter((c) => c.status === "pago").reduce((s, c) => s + c.amountCents, 0);
  const open = list.filter((c) => c.status === "aberto").reduce((s, c) => s + c.amountCents, 0);
  const overdue = list.filter((c) => c.status === "vencido").reduce((s, c) => s + c.amountCents, 0);

  const replace = (updated: ChargeView) => {
    setList((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    router.refresh();
  };

  async function saveManual(c: ChargeView) {
    setBusyId(c.id); setErr(""); setMsg("");
    try {
      const res = await api<{ charge: ChargeView; amountMismatch: boolean }>(`/api/charges/${c.id}`, "PATCH", {
        digitableLine: lineInput,
        dueDate: dueInput || undefined,
      });
      replace(res.charge);
      setEditing(null);
      if (res.amountMismatch) setMsg(u.chargeAmountMismatch);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : errMessage(locale, "internal"));
    } finally {
      setBusyId(null);
    }
  }

  async function uploadPdf(c: ChargeView, file: File) {
    setBusyId(c.id); setErr(""); setMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/charges/${c.id}/pdf`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new ApiError(res.status, data.error ?? "internal", data.message ?? "Erro");
      replace(data.charge);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : errMessage(locale, "internal"));
    } finally {
      setBusyId(null);
    }
  }

  async function setStatus(c: ChargeView, status: ChargeView["status"], paidAt?: string) {
    setBusyId(c.id); setErr(""); setMsg("");
    try {
      const res = await api<{ charge: ChargeView }>(`/api/charges/${c.id}`, "PATCH", { status, paidAt });
      replace(res.charge);
      setPayingId(null);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : errMessage(locale, "internal"));
    } finally {
      setBusyId(null);
    }
  }

  async function issue(c: ChargeView) {
    setBusyId(c.id); setErr(""); setMsg("");
    try {
      const res = await api<{ charge: ChargeView }>(`/api/charges/${c.id}/issue`, "POST");
      replace(res.charge);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : errMessage(locale, "internal"));
    } finally {
      setBusyId(null);
    }
  }

  async function checkNow(c: ChargeView) {
    setBusyId(c.id); setErr(""); setMsg("");
    try {
      const res = await api<{ charge: ChargeView }>(`/api/charges/${c.id}/check`, "POST");
      replace(res.charge);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : errMessage(locale, "internal"));
    } finally {
      setBusyId(null);
    }
  }

  async function copyLine(c: ChargeView) {
    await navigator.clipboard?.writeText(c.digitableLine).catch(() => {});
    setCopiedId(c.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const stLabel = (s: ChargeView["status"]) => u[`chargeStatus_${s}` as const];

  return (
    <section className="card stack" aria-labelledby="charges-h" style={{ gap: 16 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <h2 id="charges-h">{u.chargesTitle}</h2>
      </div>

      <div className="grid3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
        <div className="card stack" style={{ gap: 4, padding: 14 }}>
          <span className="lbl muted">{u.chargesReceived}</span>
          <b className="num" style={{ fontSize: 20 }}>{formatMoney(received, locale, currency)}</b>
        </div>
        <div className="card stack" style={{ gap: 4, padding: 14 }}>
          <span className="lbl muted">{u.chargesOpen}</span>
          <b className="num" style={{ fontSize: 20 }}>{formatMoney(open, locale, currency)}</b>
        </div>
        <div className="card stack" style={{ gap: 4, padding: 14 }}>
          <span className="lbl muted">{u.chargesOverdue}</span>
          <b className="num" style={{ fontSize: 20, color: overdue > 0 ? "var(--destructive)" : "inherit" }}>{formatMoney(overdue, locale, currency)}</b>
        </div>
      </div>

      <div className="banner info" style={{ fontSize: 13 }}>
        <p style={{ margin: 0 }}>{u.chargesManualNote}</p>
        <p className="hint" style={{ margin: "6px 0 0" }}>{providerReady ? u.chargesProviderReady : u.chargesProviderOff}</p>
      </div>

      <div aria-live="polite">
        {err && <p className="err" role="alert">{err}</p>}
        {msg && <p className="ok-msg" role="status">{msg}</p>}
      </div>

      <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0, gap: 12 }}>
        {list.map((c) => {
          const StIcon = statusIcon[c.status];
          const isEditing = editing === c.id;
          const isPaying = payingId === c.id;
          const busy = busyId === c.id;
          return (
            <li key={c.id} className="card stack" style={{ gap: 10, padding: 16 }}>
              <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                <span className="row" style={{ gap: 10, alignItems: "center" }}>
                  <span className={`pill pill-c-${c.status}`}><StIcon aria-hidden="true" /><span>{stLabel(c.status)}</span></span>
                  <b>{u.chargeInstallment(c.installmentNo, c.installmentTotal)}</b>
                  <span className="num" style={{ fontWeight: 700 }}>{formatMoney(c.amountCents, locale, c.currency)}</span>
                </span>
                <span className="hint num">
                  {c.status === "pago" && c.paidAt ? `${u.chargePaidAt} ${c.paidAt}` : `${u.chargeDue} ${c.dueDate}`}
                </span>
              </div>

              {c.digitableLine && (
                <div className="linkbox" style={{ gap: 10 }}>
                  <div className="stack" style={{ gap: 2, minWidth: 0, flex: 1 }}>
                    {c.bankName && <span className="hint" style={{ fontSize: 12 }}>{c.bankName}</span>}
                    <code className="num" style={{ fontSize: 12, overflowWrap: "anywhere" }}>{c.digitableLineFormatted}</code>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => copyLine(c)}>
                    <Copy aria-hidden="true" />{copiedId === c.id ? u.chargeLineCopied : u.chargeCopyLine}
                  </button>
                </div>
              )}

              <div className="row" style={{ gap: 8 }}>
                {c.status !== "pago" && c.status !== "cancelado" && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={busy}
                      onClick={() => { setPayingId(isPaying ? null : c.id); setEditing(null); }}
                    >
                      <Check aria-hidden="true" />{u.chargeMarkPaid}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={busy}
                      onClick={() => {
                        setEditing(isEditing ? null : c.id);
                        setPayingId(null);
                        setLineInput(c.digitableLineFormatted || c.digitableLine);
                        setDueInput(c.dueDate);
                      }}
                    >
                      {u.chargeSaveLine}
                    </button>
                    <label className="btn btn-sm" style={{ cursor: "pointer" }}>
                      <FileUp aria-hidden="true" />{u.chargeAttachPdf}
                      <input
                        type="file"
                        accept="application/pdf"
                        style={{ display: "none" }}
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadPdf(c, f); e.target.value = ""; }}
                      />
                    </label>
                    {providerReady && !c.providerId && (
                      <button type="button" className="btn btn-sm" disabled={busy} onClick={() => issue(c)}>{u.chargeIssue}</button>
                    )}
                    {c.providerId && (
                      <button type="button" className="btn btn-sm" disabled={busy} onClick={() => checkNow(c)}>
                        <RefreshCw aria-hidden="true" />{u.chargeCheckNow}
                      </button>
                    )}
                    <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => setCanceling(c)}>{u.chargeCancel}</button>
                  </>
                )}
                {c.status === "pago" && (
                  <button type="button" className="btn btn-sm" onClick={() => setReceipt(c)}>
                    <Receipt aria-hidden="true" />{en ? "Receipt" : "Recibo"}
                  </button>
                )}
                {(c.status === "pago" || c.status === "cancelado") && (
                  <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => setStatus(c, "aberto")}>{u.chargeReopen}</button>
                )}
                {c.hasPdf && (
                  <a className="btn btn-sm" href={`/api/charges/${c.id}/pdf`}><Download aria-hidden="true" />{u.chargeDownloadPdf}</a>
                )}
                {c.boletoUrl && (
                  <a className="btn btn-sm" href={c.boletoUrl} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" />{u.chargeOpenUrl}</a>
                )}
              </div>

              {isPaying && (
                <form
                  className="row"
                  style={{ gap: 8, alignItems: "flex-end" }}
                  onSubmit={(e) => { e.preventDefault(); void setStatus(c, "pago", paidDate); }}
                >
                  <div className="f" style={{ minWidth: 160 }}>
                    <label htmlFor={`paid-${c.id}`}>{u.chargePaidAt}</label>
                    <DateField id={`paid-${c.id}`} locale={locale} value={paidDate} onChange={setPaidDate} required />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{u.chargeMarkPaid}</button>
                </form>
              )}

              {isEditing && (
                <form
                  className="stack"
                  style={{ gap: 10 }}
                  onSubmit={(e) => { e.preventDefault(); void saveManual(c); }}
                >
                  <div className="f">
                    <label htmlFor={`line-${c.id}`}>{u.chargeLineLabel}</label>
                    <input
                      id={`line-${c.id}`}
                      className="in num"
                      value={lineInput}
                      onChange={(e) => setLineInput(e.target.value)}
                      placeholder="34191.79001 01043.230005 ..."
                    />
                  </div>
                  <div className="f" style={{ maxWidth: 200 }}>
                    <label htmlFor={`due-${c.id}`}>{u.chargeDue}</label>
                    <DateField id={`due-${c.id}`} locale={locale} value={dueInput} onChange={setDueInput} />
                  </div>
                  <div className="row">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{u.chargeSaveLine}</button>
                  </div>
                </form>
              )}
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={!!canceling}
        title={u.confirmTitle}
        message={en ? "Cancel this charge? History will be preserved." : "Cancelar esta cobrança? O histórico permanece registrado."}
        confirmLabel={u.chargeCancel}
        cancelLabel={t.cancel}
        danger
        busy={!!canceling && busyId === canceling.id}
        onConfirm={async () => {
          if (!canceling) return;
          const target = canceling;
          setCanceling(null);
          await setStatus(target, "cancelado");
        }}
        onCancel={() => setCanceling(null)}
      />

      <Modal
        open={!!receipt}
        title={en ? "Payment receipt" : "Recibo de pagamento"}
        closeLabel={t.close}
        onClose={() => setReceipt(null)}
      >
        {receipt && (
          <div className="stack" style={{ gap: 14 }} data-testid="charge-receipt">
            <dl className="kv" style={{ gap: "6px 14px" }}>
              {meta && (
                <>
                  <dt>{en ? "Proposal" : "Proposta"}</dt>
                  <dd>#{meta.proposalNumber} · {meta.proposalTitle}</dd>
                  <dt>{en ? "Issuer" : "Emissor"}</dt>
                  <dd>{meta.issuerName}</dd>
                  <dt>{en ? "Client" : "Cliente"}</dt>
                  <dd>{meta.clientName}</dd>
                </>
              )}
              <dt>{en ? "Installment" : "Parcela"}</dt>
              <dd>{u.chargeInstallment(receipt.installmentNo, receipt.installmentTotal)}</dd>
              <dt>{en ? "Amount paid" : "Valor pago"}</dt>
              <dd className="num"><b>{formatMoney(receipt.amountCents, locale, receipt.currency)}</b></dd>
              <dt>{u.chargePaidAt}</dt>
              <dd className="num">{receipt.paidAt || "—"}</dd>
              {receipt.bankName && (
                <>
                  <dt>{en ? "Bank" : "Banco"}</dt>
                  <dd>{receipt.bankName}</dd>
                </>
              )}
            </dl>
            <div className="row no-print">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                <Printer aria-hidden="true" />{en ? "Print receipt" : "Imprimir recibo"}
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setReceipt(null)}>{t.close}</button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}

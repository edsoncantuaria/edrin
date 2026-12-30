"use client";
import { useState } from "react";
import Link from "next/link";
import { Mail, MessageCircle } from "@/components/Icon";
import { api, ApiError } from "@/lib/client";
import { tr, apiMessage } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { whatsappUrl } from "@/lib/whatsapp";
import type { Locale } from "@/lib/types";

export type AttentionRow = { key: string; proposalId: string; title: string; client: string; phone?: string; reason: "seen_no_reply" | "expires_soon" | "stale_draft"; days: number; message: string };

export function AttentionList({ rows, locale }: { rows: AttentionRow[]; locale: Locale }) {
  const t = tr(locale);
  const u = tu(locale);
  const [open, setOpen] = useState<string | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>(() => Object.fromEntries(rows.map((r) => [r.key, r.message])));
  const [copied, setCopied] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [sentInfo, setSentInfo] = useState<Record<string, string>>({});
  const [errInfo, setErrInfo] = useState<Record<string, string>>({});

  const label = (r: AttentionRow) => (r.reason === "seen_no_reply" ? t.attn_seen_no_reply(r.days) : r.reason === "expires_soon" ? t.attn_expires_soon(r.days) : t.attn_stale_draft(r.days));

  async function copy(r: AttentionRow) {
    await navigator.clipboard?.writeText(texts[r.key]).catch(() => {});
    setCopied(r.key);
    setTimeout(() => setCopied(null), 2000);
  }

  async function sendEmail(r: AttentionRow) {
    setSending(r.key);
    setErrInfo((p) => ({ ...p, [r.key]: "" }));
    try {
      const res = await api<{ to: string }>(`/api/proposals/${r.proposalId}/email`, "POST", { kind: "reminder", message: texts[r.key] });
      setSentInfo((p) => ({ ...p, [r.key]: u.emailSentTo(res.to) }));
    } catch (e) {
      setErrInfo((p) => ({ ...p, [r.key]: apiMessage(locale, e) }));
    } finally {
      setSending(null);
    }
  }

  return (
    <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {rows.map((r) => (
        <li key={r.key} className="stack" style={{ gap: 8 }}>
          <div className="attn">
            <span><b>{r.client || r.title}</b>: {label(r)}</span>
            <span className="row">
              {r.reason === "seen_no_reply" && <button className="btn btn-sm" onClick={() => setOpen(open === r.key ? null : r.key)} aria-expanded={open === r.key}>{t.remindClient}</button>}
              {r.reason === "expires_soon" && <Link className="btn btn-sm" href={`/propostas/${r.proposalId}`}>{t.extendValidity}</Link>}
              <Link className="btn btn-sm btn-ghost" href={`/propostas/${r.proposalId}`}>{t.openProposal}</Link>
            </span>
          </div>
          {open === r.key && (
            <div className="card stack" style={{ gap: 8 }}>
              <label className="lbl" htmlFor={`m-${r.key}`}>{t.followUp}</label>
              <textarea id={`m-${r.key}`} className="in" value={texts[r.key]} onChange={(e) => setTexts({ ...texts, [r.key]: e.target.value })} />
              <p className="hint">{t.followUpHelp}</p>
              <div className="row">
                <button className="btn btn-primary btn-sm" onClick={() => copy(r)}>{copied === r.key ? t.copied : t.copy}</button>
                <a className="btn btn-sm" href={whatsappUrl(r.phone, texts[r.key])} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" />{u.whatsappSend}</a>
                <button className="btn btn-sm" disabled={sending === r.key} onClick={() => sendEmail(r)}><Mail aria-hidden="true" />{sending === r.key ? u.emailSending : u.sendByEmail}</button>
              </div>
              {sentInfo[r.key] && <p className="ok-msg" role="status">{sentInfo[r.key]}</p>}
              {errInfo[r.key] && <p className="err" role="alert">{errInfo[r.key]}</p>}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

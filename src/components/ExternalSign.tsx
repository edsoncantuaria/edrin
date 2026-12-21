"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, ExternalLink, ShieldCheck, Trash2, Upload } from "lucide-react";
import { Acc } from "./Acc";
import { api, ApiError } from "@/lib/client";
import { dateFmt, errMessage } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { Locale } from "@/lib/types";
import type { ExternalSignature } from "@/lib/service/external";

export function ExternalSign({ proposalId, locale, current }: { proposalId: string; locale: Locale; current: ExternalSignature | null }) {
  const u = tu(locale);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const base = `/api/proposals/${proposalId}/signed-pdf`;

  async function upload(file: File) {
    setBusy(true); setErr("");
    try {
      const res = await fetch(base, { method: "POST", headers: { "Content-Type": "application/pdf", "X-Filename": encodeURIComponent(file.name) }, body: file });
      if (!res.ok) { const j = (await res.json().catch(() => ({}))) as { error?: string }; throw new ApiError(res.status, j.error ?? "internal"); }
      router.refresh();
    } catch (x) { setErr(errMessage(locale, x instanceof ApiError ? x.code : "internal")); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  async function remove() {
    setBusy(true); setErr("");
    try { await api(base, "DELETE"); router.refresh(); } catch (x) { setErr(errMessage(locale, x instanceof ApiError ? x.code : "internal")); } finally { setBusy(false); }
  }

  return (
    <Acc id="ext-sign" title={u.extTitle} hint={u.extOptional} open={!!current} className="ext">
      <p className="muted">{u.extIntro}</p>
      <ol className="steps">
        <li>{u.extStep1}</li>
        <li>{u.extStep2} <a href="https://www.gov.br/pt-br/servicos/assinatura-eletronica" target="_blank" rel="noopener noreferrer">{u.extGov}<ExternalLink aria-hidden="true" size={13} /></a> · <a href="https://assinador.iti.br" target="_blank" rel="noopener noreferrer">{u.extItiSign}<ExternalLink aria-hidden="true" size={13} /></a></li>
        <li>{u.extStep3}</li>
      </ol>

      {current && (
        <div className="ext-result" data-testid="external-result">
          <p><ShieldCheck aria-hidden="true" size={18} /> <b>{u.extOk}</b> · <span className="hint">{current.filename}</span></p>
          {current.signatures.map((g, i) => (
            <dl key={i} className="kv">
              <dt>{u.extSigner}</dt><dd>{g.signer || "—"}</dd>
              <dt>{u.extIssuer}</dt><dd>{g.issuer || "—"}</dd>
              {g.signedAt && <><dt>{u.extWhen}</dt><dd>{dateFmt(locale, g.signedAt, true)}</dd></>}
              {g.validFrom && <><dt>{u.extValidity}</dt><dd>{dateFmt(locale, g.validFrom)} → {dateFmt(locale, g.validTo)}</dd></>}
            </dl>
          ))}
          <p className="hint">{u.extChecks}</p>
        </div>
      )}

      <div className="row">
        <input ref={input} id="ext-file" type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => input.current?.click()}><Upload aria-hidden="true" />{busy ? u.extUploading : current ? u.extReplace : u.extPick}</button>
        {current && <a className="btn" href={base}><Download aria-hidden="true" />{u.extDownload}</a>}
        <a className="btn btn-ghost" href="https://validar.iti.gov.br" target="_blank" rel="noopener noreferrer">{u.extValidate}<ExternalLink aria-hidden="true" size={14} /></a>
        {current && <button type="button" className="btn btn-ghost" disabled={busy} onClick={remove}><Trash2 aria-hidden="true" />{u.extRemove}</button>}
      </div>
      <p className="hint">{u.extStale}</p>
      <div aria-live="polite">{err && <p className="err" role="alert">{err}</p>}</div>
    </Acc>
  );
}

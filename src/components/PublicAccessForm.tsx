"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { apiMessage } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { Locale } from "@/lib/types";

/** Confirmação de identidade: nada da proposta chega ao navegador antes dela. */
export function PublicAccessForm({ token, locale }: { token: string; locale: Locale }) {
  const u = tu(locale);
  const router = useRouter();
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError("");
    try { await fn(); }
    catch (e) { setError(apiMessage(locale, e)); }
    finally { setBusy(false); }
  }
  const send = () => run(async () => {
    const r = await api<{ emailMasked: string }>(`/api/p/${token}/access`, "POST");
    setSentTo(r.emailMasked); setCode("");
  });
  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => { await api(`/api/p/${token}/access`, "PUT", { code }); router.refresh(); });
  };

  return (
    <div className="stack">
      <h2>{u.accessTitle}</h2>
      {!sentTo ? (
        <>
          <p>{u.accessIntro}</p>
          <div className="row"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => { void send(); }}>{u.accessSend}</button></div>
        </>
      ) : (
        <form className="stack" onSubmit={confirm}>
          <p role="status">{u.accessSent(sentTo)}</p>
          <div className="f"><label htmlFor="access-code">{u.accessCode}</label><input id="access-code" className="in num" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} /></div>
          <div className="row">
            <button className="btn btn-primary" disabled={busy || code.length !== 6}>{u.accessConfirm}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => { void send(); }}>{u.accessResend}</button>
          </div>
        </form>
      )}
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}

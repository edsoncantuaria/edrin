"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/client";
import { apiMessage } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { Locale } from "@/lib/types";

type Setup = { secret: string; qr: string };

export function TotpSetup({ locale, enabled, recoveryLeft }: { locale: Locale; enabled: boolean; recoveryLeft: number }) {
  const u = tu(locale);
  const router = useRouter();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [disabling, setDisabling] = useState(false);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setErr("");
    try { await fn(); } catch (x) { setErr(apiMessage(locale, x)); } finally { setBusy(false); }
  }
  const start = () => run(async () => { setSetup(await api<Setup>("/api/account/totp/setup", "POST")); });
  const enable = () => run(async () => {
    const r = await api<{ recoveryCodes: string[] }>("/api/account/totp/enable", "POST", { code });
    setCodes(r.recoveryCodes); setSetup(null); setCode(""); router.refresh();
  });
  const disable = () => run(async () => {
    await api("/api/account/totp/disable", "POST", { password: pw, code });
    setDisabling(false); setPw(""); setCode(""); router.refresh();
  });
  async function copy() {
    await navigator.clipboard?.writeText(codes!.join("\n")).catch(() => {});
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  if (codes) {
    return (
      <div className="stack">
        <h3>{u.totpRecoveryTitle}</h3>
        <p className="muted">{u.totpRecoveryHelp}</p>
        <div className="codes" data-testid="recovery-codes">{codes.map((c) => <span key={c}>{c}</span>)}</div>
        <div className="row"><button type="button" className="btn btn-sm" onClick={copy}>{copied ? u.totpRecoveryCopied : u.totpRecoveryCopy}</button><button type="button" className="btn btn-primary btn-sm" onClick={() => setCodes(null)}>{u.totpRecoveryDone}</button></div>
      </div>
    );
  }
  return (
    <div className="stack">
      <p className="muted">{u.totpHelp}</p>
      <p><b>{enabled ? u.totpOn : u.totpOff}</b>{enabled && <span className="hint"> · {u.totpRecoveryLeft(recoveryLeft)}</span>}</p>

      {!enabled && !setup && <div className="row"><button type="button" className="btn" onClick={start} disabled={busy}>{u.totpStart}</button></div>}
      {!enabled && setup && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); enable(); }}>
          <div className="row" style={{ alignItems: "flex-start", gap: 20 }}>
            <img className="qr" src={setup.qr} alt="QR code" width={192} height={192} />
            <div className="stack" style={{ flex: 1, minWidth: 220, gap: 8 }}>
              <p>{u.totpScan}</p>
              <code data-testid="totp-secret" style={{ overflowWrap: "anywhere", fontSize: 15 }}>{setup.secret}</code>
              <div className="f" style={{ maxWidth: 240 }}><label htmlFor="tc">{u.totpCode}</label><input id="tc" className="in num" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required maxLength={6} /></div>
              <div className="row"><button className="btn btn-primary" disabled={busy || code.length !== 6}>{u.totpConfirm}</button><button type="button" className="btn btn-ghost" onClick={() => { setSetup(null); setCode(""); }}>{u.totpCancel}</button></div>
            </div>
          </div>
        </form>
      )}

      {enabled && !disabling && <div className="row"><button type="button" className="btn btn-danger btn-sm" onClick={() => setDisabling(true)}>{u.totpDisable}</button></div>}
      {enabled && disabling && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); disable(); }}>
          <p className="muted">{u.totpDisableHelp}</p>
          <div className="grid2">
            <div className="f"><label htmlFor="dp">{u.totpPassword}</label><input id="dp" type="password" className="in" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
            <div className="f"><label htmlFor="dc">{u.otpLabel}</label><input id="dc" className="in num" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required maxLength={12} /></div>
          </div>
          <div className="row"><button className="btn btn-danger" disabled={busy || !pw || !code}>{u.totpDisable}</button><button type="button" className="btn btn-ghost" onClick={() => { setDisabling(false); setPw(""); setCode(""); }}>{u.totpCancel}</button></div>
        </form>
      )}
      <div aria-live="polite">{err && <p className="err" role="alert">{err}</p>}</div>
    </div>
  );
}

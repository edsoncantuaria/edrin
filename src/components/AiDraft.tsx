"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "@/components/Icon";
import { api, ApiError } from "@/lib/client";
import { errMessage } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { Select } from "./Inputs";
import { ClientDialog } from "./QuickCreate";
import type { Locale } from "@/lib/types";

export function AiDraft({ locale, clients }: { locale: Locale; clients: { id: string; name: string }[] }) {
  const u = tu(locale);
  const [clientList, setClientList] = useState(clients);
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [clientId, setClientId] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await api<{ id: string }>("/api/ai/draft", "POST", { prompt, clientId: clientId || undefined });
      router.push(`/propostas/${r.id}`);
    } catch (x) {
      setErr(errMessage(locale, x instanceof ApiError ? x.code : "ai_failed"));
      setBusy(false);
    }
  }
  return (
    <>
    <form className="card card-xl stack" onSubmit={go} aria-labelledby="ai-t" style={{ maxWidth: 820 }}>
      <div className="row" style={{ gap: 10 }}><span className="ibox"><Sparkles aria-hidden="true" /></span><div><h2 id="ai-t">{u.aiTitle}</h2><p className="hint">{u.aiHint}</p></div></div>
      <div className="f"><label className="sr" htmlFor="ai-p">{u.aiTitle}</label>
        <textarea id="ai-p" className="in" style={{ minHeight: 120 }} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={u.aiPlaceholder} maxLength={4000} required minLength={10} /></div>
      <div className="grid2">
        <div className="f"><label htmlFor="ai-c">{u.clientWord}</label>
          <Select id="ai-c" createLabel={u.newClientOption} onCreate={() => setCreating(true)} ariaLabel={u.clientWord} value={clientId} onChange={setClientId} options={[{ value: "", label: u.noClientYet }, ...clientList.map((c) => ({ value: c.id, label: c.name }))]} /></div>
      </div>
      <p className="hint">{u.aiPrice} {u.aiPrivacy}</p>
      <div aria-live="polite">{err && <p className="err" role="alert">{err}</p>}</div>
      <div className="row"><button className="btn btn-primary" disabled={busy || prompt.trim().length < 10}><Sparkles aria-hidden="true" />{busy ? u.aiBusy : u.aiGo}</button></div>
    </form>
    <ClientDialog locale={locale} open={creating} onClose={() => setCreating(false)} onSaved={(c) => { setClientList((l) => [...l, c]); setClientId(c.id); }} />
    </>
  );
}

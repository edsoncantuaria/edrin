"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/client";
import { errMessage, tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { Select } from "./Inputs";
import type { Locale } from "@/lib/types";

export function NewProposalForm({ locale, templates, clients, initialTemplate }: { locale: Locale; templates: { id: string; name: string }[]; clients: { id: string; name: string }[]; initialTemplate?: string }) {
  const t = tr(locale);
  const u = tu(locale);
  const router = useRouter();
  const [tpl, setTpl] = useState(initialTemplate ?? templates[0]?.id ?? "");
  const [clientId, setClientId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const p = await api<{ id: string }>("/api/proposals", "POST", { templateId: tpl || undefined, clientId: clientId || null });
      router.push(`/propostas/${p.id}`);
    } catch (err) {
      setError(errMessage(locale, err instanceof ApiError ? err.code : "internal"));
      setBusy(false);
    }
  }
  return (
    <form className="card card-xl stack" onSubmit={submit} style={{ maxWidth: 820 }}>
      <div className="f">
        <label htmlFor="tpl">{t.fromTemplate}</label>
        <Select id="tpl" ariaLabel={t.fromTemplate} value={tpl} onChange={setTpl} options={[...templates.map((x) => ({ value: x.id, label: x.name })), { value: "", label: t.blank }]} />
        <span className="hint">{u.templateHint}</span>
      </div>
      <div className="f">
        <label htmlFor="cl">{t.chooseClient}</label>
        <Select id="cl" ariaLabel={t.chooseClient} value={clientId} onChange={setClientId} options={[{ value: "", label: t.noClient }, ...clients.map((x) => ({ value: x.id, label: x.name }))]} />
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn btn-primary" style={{ justifySelf: "start", minWidth: 200 }} disabled={busy}>{t.createProposal}</button>
    </form>
  );
}

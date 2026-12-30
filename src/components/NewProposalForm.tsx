"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/client";
import { tr, apiMessage } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { Select } from "./Inputs";
import { ClientDialog, TemplateDialog } from "./QuickCreate";
import type { Locale } from "@/lib/types";

export function NewProposalForm({ locale, templates, clients, initialTemplate }: { locale: Locale; templates: { id: string; name: string }[]; clients: { id: string; name: string }[]; initialTemplate?: string }) {
  const t = tr(locale);
  const u = tu(locale);
  const router = useRouter();
  const [tpl, setTpl] = useState(initialTemplate ?? templates[0]?.id ?? "");
  const [clientId, setClientId] = useState("");
  const [templateList, setTemplateList] = useState(templates);
  const [clientList, setClientList] = useState(clients);
  const [lang, setLang] = useState<Locale>(locale);
  const [creating, setCreating] = useState<"client" | "template" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const p = await api<{ id: string }>("/api/proposals", "POST", { templateId: tpl || undefined, clientId: clientId || null, lang });
      router.push(`/propostas/${p.id}`);
    } catch (err) {
      setError(apiMessage(locale, err));
      setBusy(false);
    }
  }
  return (
    <>
    <form className="card card-xl stack" onSubmit={submit} style={{ maxWidth: 640 }}>
      <div className="f">
        <label htmlFor="tpl">{t.fromTemplate}</label>
        <Select id="tpl" ariaLabel={t.fromTemplate} value={tpl} onChange={setTpl} createLabel={u.newTemplateOption} onCreate={() => setCreating("template")} options={[...templateList.map((x) => ({ value: x.id, label: x.name })), { value: "", label: t.blank }]} />
        <span className="hint">{u.templateHint}</span>
      </div>
      <div className="f">
        <label htmlFor="cl">{t.chooseClient}</label>
        <Select id="cl" ariaLabel={t.chooseClient} value={clientId} onChange={setClientId} createLabel={u.newClientOption} onCreate={() => setCreating("client")} options={[{ value: "", label: t.noClient }, ...clientList.map((x) => ({ value: x.id, label: x.name }))]} />
      </div>
      <div className="f">
        <label htmlFor="lg">{u.proposalLanguage}</label>
        <Select id="lg" ariaLabel={u.proposalLanguage} value={lang} onChange={(v) => setLang(v as Locale)} options={[{ value: "en", label: "English" }, { value: "pt-BR", label: "Português" }, { value: "es", label: "Español" }]} />
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn btn-primary" style={{ justifySelf: "start", minWidth: 200 }} disabled={busy}>{t.createProposal}</button>
    </form>
    <ClientDialog locale={locale} open={creating === "client"} onClose={() => setCreating(null)} onSaved={(c) => { setClientList((l) => [...l, c]); setClientId(c.id); }} />
    <TemplateDialog locale={locale} open={creating === "template"} onClose={() => setCreating(null)} onSaved={(x) => { setTemplateList((l) => [...l, x]); setTpl(x.id); }} />
    </>
  );
}

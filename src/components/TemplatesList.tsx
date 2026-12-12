"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookMarked, Plus, Search } from "lucide-react";
import { ConfirmDialog } from "./ConfirmDialog";
import { Pager } from "./Pager";
import { Select } from "./Inputs";
import { api, ApiError } from "@/lib/client";
import { formatMoney } from "@/lib/money";
import { errMessage, tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { Locale } from "@/lib/types";

type Row = { id: string; name: string; items: number; totalCents: number; currency: string };

export function TemplatesList({ templates, total, page, q, locale }: { templates: Row[]; total: number; page: number; q: string; locale: Locale }) {
  const t = tr(locale);
  const u = tu(locale);
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [from, setFrom] = useState<"blank" | "starter">("starter");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function confirmRemove() {
    if (!deletingId) return;
    setBusy(true);
    try {
      await api(`/api/templates/${deletingId}`, "DELETE");
      setDeletingId(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await api<{ id: string }>("/api/templates", "POST", { name, from });
      router.push(`/modelos/${r.id}`);
    } catch (x) { setErr(errMessage(locale, x instanceof ApiError ? x.code : "internal")); setBusy(false); }
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="page-head">
        <h1>{t.templatesTitle}</h1>
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus aria-hidden="true" />{u.newTemplate}</button>
      </div>
      <p className="muted" style={{ maxWidth: 720 }}>{u.templateHint}</p>
      {creating && (
        <form className="card stack" onSubmit={create} aria-labelledby="ntl">
          <h2 id="ntl">{u.templateNew}</h2>
          <div className="grid2">
            <div className="f"><label htmlFor="tn">{u.templateName}</label><input id="tn" className="in" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus /></div>
            <div className="f"><label htmlFor="tf">{u.templateFrom}</label>
              <Select id="tf" ariaLabel={u.templateFrom} value={from} onChange={(v) => setFrom(v as "blank" | "starter")} options={[{ value: "starter", label: u.templateStarter }, { value: "blank", label: u.templateBlank }]} /></div>
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="row"><button className="btn btn-primary" disabled={busy || !name.trim()}>{u.templateCreate}</button><button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>{t.cancel}</button></div>
        </form>
      )}
      {total === 0 && !q ? (
        !creating && <div className="empty"><span className="ibox"><BookMarked aria-hidden="true" /></span><h2>{t.noTemplates}</h2><p className="muted" style={{ maxWidth: 420 }}>{t.noTemplatesBody}</p></div>
      ) : (
        <>
          <form className="toolbar" action="/modelos" role="search">
            <div className="f grow"><label className="sr" htmlFor="mq">{u.search}</label><input id="mq" name="q" type="search" className="in" placeholder={u.search} defaultValue={q} maxLength={80} /></div>
            <button className="btn"><Search aria-hidden="true" />{u.search}</button>
            {q && <Link className="btn btn-ghost" href="/modelos">{u.clear}</Link>}
          </form>
          {templates.length === 0 ? <p className="muted">{u.noMatch}</p> : (
            <div className="cards">
              {templates.map((x) => (
                <div key={x.id} className="card stack" style={{ gap: 10 }}>
                  <div><b style={{ overflowWrap: "anywhere" }}>{x.name}</b><div className="hint num">{x.items} · {formatMoney(x.totalCents, locale, x.currency)}</div></div>
                  <div className="row">
                    <Link className="btn btn-sm btn-primary" href={`/propostas/nova?modelo=${x.id}`}>{t.useTemplate}</Link>
                    <Link className="btn btn-sm" href={`/modelos/${x.id}`}>{u.templateEdits}</Link>
                    <button className="btn btn-sm btn-danger" style={{ marginLeft: "auto" }} onClick={() => setDeletingId(x.id)}>{t.delete}</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Pager base="/modelos" params={{ q }} page={page} total={total} labels={{ prev: u.prev, next: u.next, of: u.of }} />
        </>
      )}
      <ConfirmDialog open={!!deletingId} title={u.confirmTitle} message={t.confirmDelete} confirmLabel={t.delete} cancelLabel={t.cancel} danger busy={busy} onConfirm={confirmRemove} onCancel={() => setDeletingId(null)} />
    </div>
  );
}

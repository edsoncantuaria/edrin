"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookMarked, MoreVertical, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "./ConfirmDialog";
import { Modal } from "./Modal";
import { Pager } from "./Pager";
import { Select } from "./Inputs";
import { Toast, type ToastState } from "./Toast";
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
  const [menuId, setMenuId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuId(null); };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("click", close); window.removeEventListener("keydown", onKey); };
  }, [menuId]);

  async function confirmRemove() {
    if (!deletingId) return;
    setBusy(true);
    try {
      await api(`/api/templates/${deletingId}`, "DELETE");
      setDeletingId(null);
      setToast({ message: u.templateDeleted });
      router.refresh();
    } catch (x) {
      setToast({ message: errMessage(locale, x instanceof ApiError ? x.code : "internal"), tone: "err" });
      setDeletingId(null);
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
    <div className="stack" style={{ gap: 16 }}>
      <div className="page-head">
        <h1>{t.templatesTitle}</h1>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}><Plus aria-hidden="true" />{u.createTemplate}</button>
      </div>

      {total === 0 && !q ? (
        <div className="empty">
          <span className="ibox"><BookMarked aria-hidden="true" /></span>
          <h2>{t.noTemplates}</h2>
          <p className="muted" style={{ maxWidth: 460 }}>{u.templateHint}</p>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}><Plus aria-hidden="true" />{u.createTemplate}</button>
        </div>
      ) : (
        <>
          <form className="toolbar" action="/modelos" role="search">
            <div className="f grow"><label className="sr" htmlFor="mq">{u.search}</label><input id="mq" name="q" type="search" className="in" placeholder={u.search} defaultValue={q} maxLength={80} /></div>
            <button className="btn"><Search aria-hidden="true" />{u.search}</button>
          </form>
          {q && (
            <div className="chips">
              <Link className="chip" href="/modelos" aria-label={`${u.removeFilter}: ${q}`}>
                <span>{u.search}: {q}</span>
                <X aria-hidden="true" />
              </Link>
            </div>
          )}
          {templates.length === 0 ? <p className="muted">{u.noMatch}</p> : (
            <div className="cards">
              {templates.map((x) => (
                <div key={x.id} className="card stack" style={{ gap: 10 }}>
                  <div><b style={{ overflowWrap: "anywhere" }}>{x.name}</b><div className="hint num">{x.items} · {formatMoney(x.totalCents, locale, x.currency)}</div></div>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <Link className="btn btn-sm btn-primary" href={`/propostas/nova?modelo=${x.id}`}>{t.useTemplate}</Link>
                    <div className="menu-wrap">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        aria-label={`${u.rowActions} ${x.name}`}
                        aria-haspopup="menu"
                        aria-expanded={menuId === x.id}
                        onClick={(e) => { e.stopPropagation(); setMenuId(menuId === x.id ? null : x.id); }}
                        style={{ padding: "0 8px" }}
                      >
                        <MoreVertical aria-hidden="true" style={{ width: 16, height: 16 }} />
                      </button>
                      {menuId === x.id && (
                        <div className="menu-pop" role="menu">
                          <Link className="menu-item" role="menuitem" href={`/modelos/${x.id}`} onClick={() => setMenuId(null)}>
                            <Pencil aria-hidden="true" style={{ width: 15, height: 15 }} />{u.templateEdits}
                          </Link>
                          <button type="button" className="menu-item danger" role="menuitem" onClick={() => { setMenuId(null); setDeletingId(x.id); }}>
                            <Trash2 aria-hidden="true" style={{ width: 15, height: 15 }} />{t.delete}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Pager base="/modelos" params={{ q }} page={page} total={total} labels={{ prev: u.prev, next: u.next, of: u.of }} />
        </>
      )}

      <Modal open={creating} title={u.createTemplate} closeLabel={t.close} onClose={() => setCreating(false)}>
        <form className="stack" onSubmit={create}>
          <p className="hint" style={{ margin: 0 }}>{u.templateHint}</p>
          <div className="f"><label htmlFor="tn">{u.templateName}</label><input id="tn" className="in" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} /></div>
          <div className="f"><label htmlFor="tf">{u.templateFrom}</label>
            <Select id="tf" ariaLabel={u.templateFrom} value={from} onChange={(v) => setFrom(v as "blank" | "starter")} options={[{ value: "starter", label: u.templateStarter }, { value: "blank", label: u.templateBlank }]} /></div>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="row"><button className="btn btn-primary" disabled={busy || !name.trim()}>{u.templateCreate}</button><button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>{t.cancel}</button></div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deletingId} title={u.confirmTitle} message={t.confirmDelete} confirmLabel={t.delete} cancelLabel={t.cancel} danger busy={busy} onConfirm={confirmRemove} onCancel={() => setDeletingId(null)} />
      <Toast toast={toast} closeLabel={t.close} onClose={() => setToast(null)} />
    </div>
  );
}

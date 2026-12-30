"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MoreHorizontal, MoreVertical, Pencil, Plus, Search, Trash2, Upload, Users, X } from "@/components/Icon";
import { ConfirmDialog } from "./ConfirmDialog";
import { Modal } from "./Modal";
import { Pager } from "./Pager";
import { PhotoField } from "./Inputs";
import { Toast, type ToastState } from "./Toast";
import { api, ApiError } from "@/lib/client";
import { tr, apiMessage, errMessage } from "@/lib/i18n";
import { formatPhone } from "@/lib/br";
import { maskTaxInput } from "@/lib/masks";
import { tx } from "@/lib/i18n-extra";
import { tu } from "@/lib/i18n-ui";
import type { Locale } from "@/lib/types";

export type ClientRecord = { id: string; name: string; company: string; email: string; phone: string; document: string; notes: string; avatar?: string };
type C = ClientRecord & { proposals: number };

export function ClientForm({ c, locale, onDone, onSaved, onDeleted }: { c?: ClientRecord; locale: Locale; onDone: () => void; onSaved: (saved: ClientRecord) => void; onDeleted?: () => void }) {
  const t = tr(locale);
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [askDel, setAskDel] = useState(false);
  const [avatar, setAvatar] = useState(c?.avatar ?? "");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    e.stopPropagation();
    const f = new FormData(e.currentTarget);
    const body = { name: f.get("name"), company: f.get("company"), email: f.get("email"), phone: f.get("phone"), document: f.get("document"), notes: f.get("notes"), avatar };
    setBusy(true); setErr("");
    try { const saved = await api<ClientRecord>(c ? `/api/clients/${c.id}` : "/api/clients", c ? "PUT" : "POST", body); router.refresh(); onSaved(saved); onDone(); }
    catch (x) { setErr(apiMessage(locale, x)); setBusy(false); }
  }
  async function remove() {
    if (!c) return;
    setBusy(true);
    try { await api(`/api/clients/${c.id}`, "DELETE"); router.refresh(); onDeleted?.(); onDone(); }
    finally { setBusy(false); setAskDel(false); }
  }
  const id = c?.id ?? "new";
  return (
    <form className="stack" onSubmit={submit}>
      <div className="grid2">
        <div className="f"><label htmlFor={`n-${id}`}>{t.name}</label><input id={`n-${id}`} name="name" className="in" defaultValue={c?.name} required maxLength={160} /></div>
        <div className="f"><label htmlFor={`c-${id}`}>{t.company}</label><input id={`c-${id}`} name="company" className="in" defaultValue={c?.company} maxLength={160} /></div>
        <div className="f"><label htmlFor={`e-${id}`}>{t.email}</label><input id={`e-${id}`} name="email" type="email" className="in" defaultValue={c?.email} /></div>
        <div className="f"><label htmlFor={`p-${id}`}>{t.phone}</label><input id={`p-${id}`} name="phone" className="in" defaultValue={c?.phone} inputMode="tel" maxLength={40} pattern="\+?[0-9\s\(\)\.\-]{8,}" onBlur={(e) => { e.target.value = formatPhone(e.target.value); }} /></div>
        <div className="f"><label htmlFor={`d-${id}`}>{tx(locale).clientDocument}</label><input id={`d-${id}`} name="document" className="in num" defaultValue={c?.document} inputMode="numeric" maxLength={20} onBlur={(e) => maskTaxInput(e.target, errMessage(locale, "document_invalid"))} /></div>
      </div>
      <PhotoField value={avatar} onChange={setAvatar} locale={locale} label={tu(locale).clientPhoto} />
      <div className="f"><label htmlFor={`o-${id}`}>{t.notes}</label><textarea id={`o-${id}`} name="notes" className="in" defaultValue={c?.notes} /></div>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row">
        <button className="btn btn-primary" disabled={busy}>{t.save}</button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>{t.cancel}</button>
        {c && onDeleted && <button type="button" className="btn btn-danger" style={{ marginLeft: "auto" }} onClick={() => setAskDel(true)}>{t.delete}</button>}
      </div>
      <ConfirmDialog open={askDel} title={tu(locale).confirmTitle} message={t.confirmDelete} confirmLabel={t.delete} cancelLabel={t.cancel} danger busy={busy} onConfirm={remove} onCancel={() => setAskDel(false)} />
    </form>
  );
}

export function ClientsManager({ clients, total, page, q, locale }: { clients: C[]; total: number; page: number; q: string; locale: Locale }) {
  const t = tr(locale);
  const u = tu(locale);
  const router = useRouter();
  const csvRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [headerMenu, setHeaderMenu] = useState(false);
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<C | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const current = clients.find((c) => c.id === editing);

  useEffect(() => {
    if (!headerMenu && !rowMenuId) return;
    const close = () => { setHeaderMenu(false); setRowMenuId(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("click", close); window.removeEventListener("keydown", onKey); };
  }, [headerMenu, rowMenuId]);

  async function onCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await fetch("/api/import?kind=clients", { method: "POST", body: await file.text() });
      const data = await res.json();
      if (!res.ok) throw new ApiError(res.status, data.error, data.message);
      setToast({ message: t.imported(data.imported), actionLabel: t.createProposal, actionHref: "/propostas/nova" });
      router.refresh();
    } catch (x) {
      setToast({ message: apiMessage(locale, x), tone: "err" });
    } finally {
      if (csvRef.current) csvRef.current.value = "";
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api(`/api/clients/${deleting.id}`, "DELETE");
      setDeleting(null);
      setToast({ message: u.clientDeleted });
      router.refresh();
    } catch (x) {
      setToast({ message: apiMessage(locale, x), tone: "err" });
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page-head">
        <h1>{t.clientsTitle}</h1>
        <div className="row" style={{ gap: 8 }}>
          <div className="menu-wrap">
            <button
              type="button"
              className="btn btn-sm"
              aria-label={u.rowActions}
              aria-haspopup="menu"
              aria-expanded={headerMenu}
              onClick={(e) => { e.stopPropagation(); setRowMenuId(null); setHeaderMenu((v) => !v); }}
              style={{ padding: "0 10px", minHeight: 34 }}
            >
              <MoreHorizontal aria-hidden="true" />
            </button>
            {headerMenu && (
              <div className="menu-pop" role="menu">
                <button
                  type="button"
                  className="menu-item"
                  role="menuitem"
                  onClick={() => { setHeaderMenu(false); csvRef.current?.click(); }}
                >
                  <Upload aria-hidden="true" style={{ width: 15, height: 15 }} />{t.importCsv}
                </button>
              </div>
            )}
          </div>
          <input ref={csvRef} type="file" accept=".csv,text/csv" hidden onChange={onCsvFile} aria-label={t.importCsv} />
          <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}><Plus aria-hidden="true" />{u.addClient}</button>
        </div>
      </div>

      {total === 0 && !q ? (
        <div className="empty">
          <span className="ibox"><Users aria-hidden="true" /></span>
          <h2>{t.noClients}</h2>
          <p className="muted" style={{ maxWidth: 420 }}>{t.noClientsBody}</p>
          <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}><Plus aria-hidden="true" />{u.addClient}</button>
        </div>
      ) : (
        <>
          <form className="toolbar" action="/clientes" role="search">
            <div className="f grow"><label className="sr" htmlFor="cq">{u.search}</label><input id="cq" name="q" type="search" className="in" placeholder={u.search} defaultValue={q} maxLength={80} /></div>
            <button className="btn"><Search aria-hidden="true" />{u.search}</button>
          </form>
          {q && (
            <div className="chips">
              <Link className="chip" href="/clientes" aria-label={`${u.removeFilter}: ${q}`}>
                <span>{u.search}: {q}</span>
                <X aria-hidden="true" />
              </Link>
            </div>
          )}
          {clients.length === 0 ? <p className="muted">{u.noMatch}</p> : (
            <div className="tbl-wrap" style={{ overflow: "visible" }}>
              <table className="tbl resp">
                <thead><tr><th scope="col">{u.colName}</th><th scope="col">{u.colCompany}</th><th scope="col">{u.colEmail}</th><th scope="col" className="n">{u.colProposals}</th><th scope="col" style={{ width: 48 }}><span className="sr">{u.rowActions}</span></th></tr></thead>
                <tbody>
                  {clients.map((c, idx) => {
                    const openUp = clients.length > 2 && idx >= clients.length - 2;
                    return (
                      <tr key={c.id} className="click-row" onClick={() => setEditing(c.id)}>
                        <td><span className="cell-with-avatar">{c.avatar ? <img className="avatar" src={c.avatar} alt="" /> : <span className="avatar-fallback" aria-hidden="true">{c.name.trim().slice(0, 1).toUpperCase()}</span>}<b>{c.name}</b></span></td>
                        <td data-l={u.colCompany}>{c.company || "—"}</td>
                        <td data-l={u.colEmail}>{c.email || "—"}</td>
                        <td className="n" data-l={u.colProposals}>{c.proposals}</td>
                        <td className="n" onClick={(e) => e.stopPropagation()}>
                          <div className="menu-wrap">
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              aria-label={`${u.rowActions} ${c.name}`}
                              aria-haspopup="menu"
                              aria-expanded={rowMenuId === c.id}
                              onClick={(e) => { e.stopPropagation(); setHeaderMenu(false); setRowMenuId(rowMenuId === c.id ? null : c.id); }}
                              style={{ padding: "0 8px" }}
                            >
                              <MoreVertical aria-hidden="true" style={{ width: 16, height: 16 }} />
                            </button>
                            {rowMenuId === c.id && (
                              <div className={`menu-pop${openUp ? " up" : ""}`} role="menu">
                                <button type="button" className="menu-item" role="menuitem" onClick={() => { setRowMenuId(null); setEditing(c.id); }}>
                                  <Pencil aria-hidden="true" style={{ width: 15, height: 15 }} />{t.edit}
                                </button>
                                <button type="button" className="menu-item danger" role="menuitem" onClick={() => { setRowMenuId(null); setDeleting(c); }}>
                                  <Trash2 aria-hidden="true" style={{ width: 15, height: 15 }} />{t.delete}
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pager base="/clientes" params={{ q }} page={page} total={total} labels={{ nav: u.pagination, prev: u.prev, next: u.next, of: u.of }} />
        </>
      )}

      <Modal
        open={editing === "new" || Boolean(current)}
        title={current ? u.editClient : u.addClient}
        closeLabel={t.close}
        onClose={() => setEditing(null)}
        wide
      >
        <ClientForm
          key={current?.id ?? "new"}
          c={current}
          locale={locale}
          onDone={() => setEditing(null)}
          onSaved={() => setToast({ message: u.clientSaved, actionLabel: t.createProposal, actionHref: "/propostas/nova" })}
          onDeleted={() => setToast({ message: u.clientDeleted })}
        />
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title={u.confirmTitle}
        message={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        danger
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />

      <Toast toast={toast} closeLabel={t.close} onClose={() => setToast(null)} />
    </div>
  );
}

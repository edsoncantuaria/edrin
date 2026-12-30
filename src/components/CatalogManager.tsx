"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MoreHorizontal, MoreVertical, Package, Pencil, Plus, Search, Trash2, Upload, X } from "@/components/Icon";
import { ConfirmDialog } from "./ConfirmDialog";
import { Modal } from "./Modal";
import { Pager } from "./Pager";
import { MoneyInput } from "./Inputs";
import { Toast, type ToastState } from "./Toast";
import { api, ApiError } from "@/lib/client";
import { tr, apiMessage } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { tu } from "@/lib/i18n-ui";
import { defaultCurrency, type Locale } from "@/lib/types";

export type CatalogRecord = { id: string; name: string; description: string; unit: string; priceCents: number };
type Row = CatalogRecord;

export function ItemForm({ row, locale, onDone, onSaved, onDeleted }: { row?: Row; locale: Locale; onDone: () => void; onSaved: (saved: CatalogRecord) => void; onDeleted?: () => void }) {
  const t = tr(locale);
  const router = useRouter();
  const [cents, setCents] = useState(row?.priceCents ?? 0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [askDel, setAskDel] = useState(false);
  const id = row?.id ?? "new";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    e.stopPropagation();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr("");
    try { const saved = await api<CatalogRecord>(row ? `/api/catalog/${row.id}` : "/api/catalog", row ? "PUT" : "POST", { name: f.get("name"), description: f.get("description"), unit: f.get("unit"), priceCents: cents }); router.refresh(); onSaved(saved); onDone(); }
    catch (x) { setErr(apiMessage(locale, x)); setBusy(false); }
  }
  async function remove() {
    if (!row) return;
    setBusy(true);
    try { await api(`/api/catalog/${row.id}`, "DELETE"); router.refresh(); onDeleted?.(); onDone(); }
    finally { setBusy(false); setAskDel(false); }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="grid3">
        <div className="f"><label htmlFor={`n-${id}`}>{t.name}</label><input id={`n-${id}`} name="name" className="in" defaultValue={row?.name} required maxLength={200} /></div>
        <div className="f"><label htmlFor={`u-${id}`}>{t.unit}</label><input id={`u-${id}`} name="unit" className="in" defaultValue={row?.unit} maxLength={20} /></div>
        <div className="f"><label htmlFor={`p-${id}`}>{t.price}</label><MoneyInput id={`p-${id}`} cents={cents} onChange={setCents} locale={locale} /></div>
      </div>
      <div className="f"><label htmlFor={`d-${id}`}>{t.description}</label><textarea id={`d-${id}`} name="description" className="in" defaultValue={row?.description} maxLength={1000} /></div>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row">
        <button className="btn btn-primary" disabled={busy}>{t.save}</button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>{t.cancel}</button>
        {row && onDeleted && <button type="button" className="btn btn-danger" style={{ marginLeft: "auto" }} onClick={() => setAskDel(true)}>{t.delete}</button>}
      </div>
      <ConfirmDialog open={askDel} title={tu(locale).confirmTitle} message={t.confirmDelete} confirmLabel={t.delete} cancelLabel={t.cancel} danger busy={busy} onConfirm={remove} onCancel={() => setAskDel(false)} />
    </form>
  );
}

export function CatalogManager({ items, total, page, q, locale }: { items: Row[]; total: number; page: number; q: string; locale: Locale }) {
  const t = tr(locale);
  const u = tu(locale);
  const router = useRouter();
  const csvRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [headerMenu, setHeaderMenu] = useState(false);
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const current = items.find((r) => r.id === editing);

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
      const res = await fetch("/api/import?kind=catalog", { method: "POST", body: await file.text() });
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
      await api(`/api/catalog/${deleting.id}`, "DELETE");
      setDeleting(null);
      setToast({ message: u.itemDeleted });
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
        <h1>{t.catalogTitle}</h1>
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
          <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}><Plus aria-hidden="true" />{u.addItem}</button>
        </div>
      </div>

      {total === 0 && !q ? (
        <div className="empty">
          <span className="ibox"><Package aria-hidden="true" /></span>
          <h2>{t.noCatalog}</h2>
          <p className="muted" style={{ maxWidth: 420 }}>{t.noCatalogBody}</p>
          <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}><Plus aria-hidden="true" />{u.addItem}</button>
        </div>
      ) : (
        <>
          <form className="toolbar" action="/catalogo" role="search">
            <div className="f grow"><label className="sr" htmlFor="kq">{u.search}</label><input id="kq" name="q" type="search" className="in" placeholder={u.search} defaultValue={q} maxLength={80} /></div>
            <button className="btn"><Search aria-hidden="true" />{u.search}</button>
          </form>
          {q && (
            <div className="chips">
              <Link className="chip" href="/catalogo" aria-label={`${u.removeFilter}: ${q}`}>
                <span>{u.search}: {q}</span>
                <X aria-hidden="true" />
              </Link>
            </div>
          )}
          {items.length === 0 ? <p className="muted">{u.noMatch}</p> : (
            <div className="tbl-wrap" style={{ overflow: "visible" }}>
              <table className="tbl resp">
                <thead><tr><th scope="col">{u.colItem}</th><th scope="col">{u.colDescription}</th><th scope="col">{u.colUnit}</th><th scope="col" className="n">{u.colPrice}</th><th scope="col" style={{ width: 48 }}><span className="sr">{u.rowActions}</span></th></tr></thead>
                <tbody>
                  {items.map((r, idx) => {
                    const openUp = items.length > 2 && idx >= items.length - 2;
                    return (
                      <tr key={r.id} className="click-row" onClick={() => setEditing(r.id)}>
                        <td><b>{r.name}</b></td>
                        <td className="muted">{r.description || "—"}</td>
                        <td data-l={u.colUnit}>{r.unit || "—"}</td>
                        <td className="n" data-l={u.colPrice}><b>{formatMoney(r.priceCents, locale, defaultCurrency(locale))}</b></td>
                        <td className="n" onClick={(e) => e.stopPropagation()}>
                          <div className="menu-wrap">
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              aria-label={`${u.rowActions} ${r.name}`}
                              aria-haspopup="menu"
                              aria-expanded={rowMenuId === r.id}
                              onClick={(e) => { e.stopPropagation(); setHeaderMenu(false); setRowMenuId(rowMenuId === r.id ? null : r.id); }}
                              style={{ padding: "0 8px" }}
                            >
                              <MoreVertical aria-hidden="true" style={{ width: 16, height: 16 }} />
                            </button>
                            {rowMenuId === r.id && (
                              <div className={`menu-pop${openUp ? " up" : ""}`} role="menu">
                                <button type="button" className="menu-item" role="menuitem" onClick={() => { setRowMenuId(null); setEditing(r.id); }}>
                                  <Pencil aria-hidden="true" style={{ width: 15, height: 15 }} />{t.edit}
                                </button>
                                <button type="button" className="menu-item danger" role="menuitem" onClick={() => { setRowMenuId(null); setDeleting(r); }}>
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
          <Pager base="/catalogo" params={{ q }} page={page} total={total} labels={{ nav: u.pagination, prev: u.prev, next: u.next, of: u.of }} />
        </>
      )}

      <Modal
        open={editing === "new" || Boolean(current)}
        title={current ? u.editItem : u.addItem}
        closeLabel={t.close}
        onClose={() => setEditing(null)}
        wide
      >
        <ItemForm
          key={current?.id ?? "new"}
          row={current}
          locale={locale}
          onDone={() => setEditing(null)}
          onSaved={() => setToast({ message: u.itemSaved, actionLabel: t.createProposal, actionHref: "/propostas/nova" })}
          onDeleted={() => setToast({ message: u.itemDeleted })}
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

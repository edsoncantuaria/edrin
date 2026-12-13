"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, FileText, MoreVertical, Plus, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "./ConfirmDialog";
import { Select } from "./Inputs";
import { Pager } from "./Pager";
import { StatusPill } from "./StatusPill";
import { Toast, type ToastState } from "./Toast";
import { api, ApiError } from "@/lib/client";
import { dateFmt, errMessage, statusLabel, tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { formatMoney } from "@/lib/money";
import { STATUSES, type Status } from "@/lib/status";
import type { ListItem } from "@/lib/service/proposals";
import type { Locale } from "@/lib/types";

export function ProposalsList({ items, counts, total, page, q, status, locale }: { items: ListItem[]; counts: Record<string, number>; total: number; page: number; q: string; status: string; locale: Locale }) {
  const t = tr(locale);
  const u = tu(locale);
  const router = useRouter();
  const [menuId, setMenuId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ListItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuId(null); };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("click", close); window.removeEventListener("keydown", onKey); };
  }, [menuId]);

  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const buildUrl = (nextQ: string, nextStatus: string) => {
    const qs = [nextQ && `q=${encodeURIComponent(nextQ)}`, nextStatus && `status=${encodeURIComponent(nextStatus)}`].filter(Boolean).join("&");
    return `/propostas${qs ? `?${qs}` : ""}`;
  };

  const statusOptions = [
    { value: "", label: `${t.all} (${all})` },
    ...STATUSES.filter((s) => counts[s] || s === status).map((s) => ({
      value: s,
      label: `${statusLabel(locale, s)} (${counts[s] ?? 0})`,
    })),
  ];

  async function duplicate(id: string) {
    setBusy(true); setMenuId(null);
    try {
      const p = await api<{ id: string }>(`/api/proposals/${id}/duplicate`, "POST");
      router.push(`/propostas/${p.id}`);
    } catch (e) {
      setToast({ message: errMessage(locale, e instanceof ApiError ? e.code : "internal"), tone: "err" });
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api(`/api/proposals/${deleting.id}`, "DELETE");
      setDeleting(null);
      setToast({ message: u.proposalDeleted, actionLabel: t.createProposal, actionHref: "/propostas/nova" });
      router.refresh();
    } catch (e) {
      setToast({ message: errMessage(locale, e instanceof ApiError ? e.code : "internal"), tone: "err" });
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  }

  if (all === 0) {
    return (
      <div className="empty">
        <span className="ibox"><FileText aria-hidden="true" /></span>
        <h2>{t.noProposals}</h2>
        <p className="muted" style={{ maxWidth: 420 }}>{t.noProposalsBody}</p>
        <Link href="/propostas/nova" className="btn btn-primary"><Plus aria-hidden="true" />{t.createProposal}</Link>
      </div>
    );
  }
  return (
    <div className="stack">
      <form className="toolbar" action="/propostas" role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="f grow">
          <label className="sr" htmlFor="q">{t.searchProposals}</label>
          <input
            id="q"
            name="q"
            type="search"
            className="in"
            placeholder={t.searchProposals}
            defaultValue={q}
            maxLength={80}
            onChange={(e) => {
              const nextQ = e.target.value.trim();
              if (searchTimer.current) clearTimeout(searchTimer.current);
              searchTimer.current = setTimeout(() => router.push(buildUrl(nextQ, status)), 400);
            }}
          />
        </div>
        <div className="filter-sel">
          <Select
            id="status-filter"
            ariaLabel={u.filterStatus}
            value={status}
            onChange={(nextStatus) => router.push(buildUrl(q, nextStatus))}
            options={statusOptions}
          />
        </div>
      </form>

      {(q || status) && (
        <div className="chips" role="group" aria-label={u.filterStatus}>
          {status && (
            <Link className="chip" href={buildUrl(q, "")} aria-label={`${u.removeFilter}: ${statusLabel(locale, status as Status)}`}>
              <span>{u.colStatus}: {statusLabel(locale, status as Status)}</span>
              <X aria-hidden="true" />
            </Link>
          )}
          {q && (
            <Link className="chip" href={buildUrl("", status)} aria-label={`${u.removeFilter}: ${q}`}>
              <span>{u.search}: {q}</span>
              <X aria-hidden="true" />
            </Link>
          )}
          <Link className="btn btn-sm btn-ghost" href="/propostas">{u.clear}</Link>
        </div>
      )}

      {items.length === 0 ? <p className="muted">{u.noMatch}</p> : (
        <div className="tbl-wrap" style={{ overflow: "visible" }}>
          <table className="tbl resp">
            <thead>
              <tr>
                <th scope="col">{t.proposalsTitle}</th>
                <th scope="col">{u.colClient}</th>
                <th scope="col">{u.colStatus}</th>
                <th scope="col">{t.validUntil}</th>
                <th scope="col" className="n">{u.colTotal}</th>
                <th scope="col" style={{ width: 48 }}><span className="sr">{u.rowActions}</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((i, idx) => {
                const canDelete = i.status === "rascunho" && i.version === 1;
                const openUp = items.length > 2 && idx >= items.length - 2;
                return (
                  <tr
                    key={i.id}
                    className="click-row"
                    onClick={() => router.push(`/propostas/${i.id}`)}
                  >
                    <td>
                      <Link className="rowlink" href={`/propostas/${i.id}`} onClick={(e) => e.stopPropagation()}>{i.title || "—"}</Link>
                      <div className="hint">#{i.number} · {t.version} {i.version} · {u.colUpdated} {dateFmt(locale, i.updatedAt)}</div>
                    </td>
                    <td data-l={u.colClient}>{i.clientName || "—"}</td>
                    <td><StatusPill status={i.status} locale={locale} /></td>
                    <td className="num" data-l={t.validUntil}>{i.expiresAt ? dateFmt(locale, i.expiresAt) : "—"}</td>
                    <td className="n"><b>{formatMoney(i.totalCents, locale, i.currency)}</b></td>
                    <td className="n" onClick={(e) => e.stopPropagation()}>
                      <div className="menu-wrap">
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          aria-label={`${u.rowActions} ${i.title || `#${i.number}`}`}
                          aria-expanded={menuId === i.id}
                          aria-haspopup="menu"
                          disabled={busy}
                          onClick={(e) => { e.stopPropagation(); setMenuId(menuId === i.id ? null : i.id); }}
                          style={{ padding: "0 8px" }}
                        >
                          <MoreVertical aria-hidden="true" style={{ width: 16, height: 16 }} />
                        </button>
                        {menuId === i.id && (
                          <div className={`menu-pop${openUp ? " up" : ""}`} role="menu">
                            <Link className="menu-item" role="menuitem" href={`/propostas/${i.id}`} onClick={() => setMenuId(null)}>
                              <ExternalLink aria-hidden="true" style={{ width: 15, height: 15 }} />{t.openProposal}
                            </Link>
                            <button type="button" className="menu-item" role="menuitem" onClick={() => void duplicate(i.id)}>
                              <Copy aria-hidden="true" style={{ width: 15, height: 15 }} />{t.duplicate}
                            </button>
                            {canDelete && (
                              <button type="button" className="menu-item danger" role="menuitem" onClick={() => { setMenuId(null); setDeleting(i); }}>
                                <Trash2 aria-hidden="true" style={{ width: 15, height: 15 }} />{t.delete}
                              </button>
                            )}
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
      <Pager base="/propostas" params={{ q, status }} page={page} total={total} labels={{ prev: u.prev, next: u.next, of: u.of }} />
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

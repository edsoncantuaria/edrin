"use client";
import { useState } from "react";
import Link from "next/link";
import { Bell, Check } from "@/components/Icon";
import { Tooltip } from "./Inputs";
import { useDismiss } from "./useDismiss";
import { api } from "@/lib/client";
import { dateFmt } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { NotificationItem } from "@/lib/service/notifications";
import type { Locale } from "@/lib/types";

export function NotificationsBell({ locale, initialUnread }: { locale: Locale; initialUnread: number }) {
  const u = tu(locale);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(initialUnread);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const wrap = useDismiss<HTMLDivElement>(open, () => setOpen(false));

  async function load() {
    setLoading(true);
    setFailed(false);
    try {
      const res = await api<{ items: NotificationItem[]; unread: number }>("/api/notifications");
      setItems(res.items);
      setUnread(res.unread);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  function toggle() {
    setOpen(!open);
    if (!open) void load();
  }

  async function markAll() {
    const res = await api<{ unread: number }>("/api/notifications/read", "POST", {});
    setUnread(res.unread);
    setItems((prev) => prev?.map((i) => ({ ...i, readAt: i.readAt ?? new Date().toISOString() })) ?? null);
  }

  async function markOne(id: string) {
    const res = await api<{ unread: number }>("/api/notifications/read", "POST", { id });
    setUnread(res.unread);
    setItems((prev) => prev?.map((i) => (i.id === id ? { ...i, readAt: i.readAt ?? new Date().toISOString() } : i)) ?? null);
  }

  return (
    <div ref={wrap} className="notif-wrap">
      <Tooltip label={u.notifTitle} align="right">
        <button
          type="button"
          className="icon-btn"
          onClick={toggle}
          aria-expanded={open}
          aria-label={unread > 0 ? `${u.notifTitle} (${u.notifUnread(unread)})` : u.notifTitle}
        >
          <Bell size={20} />
          {unread > 0 && <span className="notif-dot" aria-hidden="true" />}
        </button>
      </Tooltip>
      {open && (
        <div className="card stack notif-pop" role="region" aria-label={u.notifTitle}>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <b style={{ fontSize: 14 }}>{u.notifTitle}</b>
            {unread > 0 && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={markAll}>
                <Check aria-hidden="true" />{u.notifMarkAll}
              </button>
            )}
          </div>
          {failed ? (
            <p className="hint" role="alert">{u.loadFailed} <button type="button" className="link" onClick={() => { void load(); }}>{u.retry}</button></p>
          ) : loading && !items ? (
            <div className="skel" style={{ height: 48 }} />
          ) : !items || items.length === 0 ? (
            <p className="hint" style={{ margin: 0 }}>{u.notifEmpty}</p>
          ) : (
            <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0, gap: 6 }}>
              {items.map((n) => {
                const content = (
                  <div className="stack" style={{ gap: 2 }}>
                    <span style={{ fontWeight: n.readAt ? 500 : 600, fontSize: 13 }}>{n.title}</span>
                    {n.body && <span className="hint" style={{ fontSize: 12 }}>{n.body}</span>}
                    <span className="hint num" style={{ fontSize: 11 }}>{dateFmt(locale, n.createdAt, true)}</span>
                  </div>
                );
                return (
                  <li
                    key={n.id}
                    className={`notif-item${n.readAt ? "" : " unread"}`}
                  >
                    {n.proposalId ? (
                      <Link
                        href={`/propostas/${n.proposalId}`}
                        onClick={() => { if (!n.readAt) void markOne(n.id); setOpen(false); }}
                        style={{ textDecoration: "none", color: "inherit", display: "block" }}
                      >
                        {content}
                      </Link>
                    ) : content}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

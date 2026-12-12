"use client";
import { useState } from "react";
import Link from "next/link";
import { Bell, Check } from "lucide-react";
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

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      try {
        const res = await api<{ items: NotificationItem[]; unread: number }>("/api/notifications");
        setItems(res.items);
        setUnread(res.unread);
      } finally {
        setLoading(false);
      }
    }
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
    <div style={{ position: "relative" }}>
      <button
        type="button"
        className="nav"
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread > 0 ? `${u.notifTitle} (${u.notifUnread(unread)})` : u.notifTitle}
        style={{ width: "100%", justifyContent: "space-between", background: "transparent", border: 0, cursor: "pointer" }}
      >
        <span className="row" style={{ gap: 10 }}>
          <Bell aria-hidden="true" />
          <span>{u.notifTitle}</span>
        </span>
        {unread > 0 && (
          <span className="num" style={{ background: "var(--primary)", color: "var(--primary-foreground)", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: "var(--r-sm)" }}>
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          className="card stack"
          role="region"
          aria-label={u.notifTitle}
          style={{
            position: "absolute", left: 0, bottom: 48, width: 300, maxHeight: 380, overflowY: "auto",
            zIndex: 40, boxShadow: "var(--shadow-float)", gap: 10, padding: 14,
          }}
        >
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <b style={{ fontSize: 14 }}>{u.notifTitle}</b>
            {unread > 0 && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={markAll}>
                <Check aria-hidden="true" />{u.notifMarkAll}
              </button>
            )}
          </div>
          {loading && !items ? (
            <div className="skel" style={{ height: 48 }} />
          ) : !items || items.length === 0 ? (
            <p className="hint" style={{ margin: 0 }}>{u.notifEmpty}</p>
          ) : (
            <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0, gap: 8 }}>
              {items.map((n) => {
                const content = (
                  <div className="stack" style={{ gap: 2 }}>
                    <span style={{ fontWeight: n.readAt ? 500 : 700, fontSize: 13 }}>{n.title}</span>
                    {n.body && <span className="hint" style={{ fontSize: 12 }}>{n.body}</span>}
                    <span className="hint num" style={{ fontSize: 11 }}>{dateFmt(locale, n.createdAt, true)}</span>
                  </div>
                );
                return (
                  <li
                    key={n.id}
                    style={{
                      padding: 10, borderRadius: "var(--r-md)",
                      background: n.readAt ? "transparent" : "var(--muted)",
                      border: "1px solid var(--border)",
                    }}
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

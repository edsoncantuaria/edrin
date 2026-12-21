"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Check } from "lucide-react";
import { Tooltip } from "./Inputs";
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
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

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
    <div ref={wrap} className="notif-wrap">
      <Tooltip label={u.notifTitle} align="right">
        <button
          type="button"
          className="topbar-icon-btn"
          onClick={toggle}
          aria-expanded={open}
          aria-label={unread > 0 ? `${u.notifTitle} (${u.notifUnread(unread)})` : u.notifTitle}
        >
          <Bell aria-hidden="true" size={16} />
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
          {loading && !items ? (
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

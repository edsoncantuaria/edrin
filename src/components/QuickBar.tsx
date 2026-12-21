"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Moon, Search, Sun } from "lucide-react";
import { Tooltip } from "./Inputs";
import { api } from "@/lib/client";
import { tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import type { Locale } from "@/lib/types";

type SearchResult = {
  proposals: { id: string; number: number; title: string; status: string; client: string }[];
  clients: { id: string; name: string; company: string; email: string }[];
  catalog: { id: string; name: string; price_cents: number }[];
};

type Entry = { label: string; sub?: string; href: string };

export function QuickBar({ locale }: { locale: Locale }) {
  const t = tr(locale);
  const u = tu(locale);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<SearchResult | null>(null);
  const [idx, setIdx] = useState(0);
  const [dark, setDark] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => {
      const cur = document.documentElement.dataset.theme;
      setDark(cur === "dark" || (!cur && Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches)));
    };
    const id = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        router.push("/propostas/nova");
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(id);
  }, [open]);

  const close = () => {
    setOpen(false);
    setQ("");
    setRes(null);
    setIdx(0);
  };

  useEffect(() => {
    if (!open || !q.trim()) return;
    const timer = setTimeout(async () => {
      try {
        const data = await api<SearchResult>(`/api/search?q=${encodeURIComponent(q.trim())}`);
        setRes(data);
        setIdx(0);
      } catch {
        // ignora erros transitórios durante digitação
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [open, q]);

  function toggleTheme() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.cookie = `edrin_theme=${next}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
    setDark(!dark);
  }

  const staticNav: Entry[] = [
    { label: t.newProposal, sub: "Alt+N", href: "/propostas/nova" },
    { label: t.navToday, href: "/hoje" },
    { label: t.navProposals, href: "/propostas" },
    { label: t.navClients, href: "/clientes" },
    { label: t.navCatalog, href: "/catalogo" },
    { label: t.navTemplates, href: "/modelos" },
    { label: t.navResults, href: "/resultados" },
    { label: t.navAccount, href: "/conta" },
  ];

  const entries: Entry[] = q.trim()
    ? [
        ...(res?.proposals ?? []).map((p) => ({ label: `#${p.number} ${p.title}`, sub: p.client || p.status, href: `/propostas/${p.id}` })),
        ...(res?.clients ?? []).map((c) => ({ label: c.name, sub: c.company || c.email, href: `/clientes?q=${encodeURIComponent(c.name)}` })),
        ...(res?.catalog ?? []).map((i) => ({ label: i.name, sub: t.navCatalog, href: `/catalogo?q=${encodeURIComponent(i.name)}` })),
        ...staticNav.filter((s) => s.label.toLowerCase().includes(q.trim().toLowerCase())),
      ]
    : staticNav;

  function go(href: string) {
    close();
    router.push(href);
  }

  return (
    <>
      <div className="quick-tools">
        <button
          type="button"
          className="topbar-search"
          onClick={() => setOpen(true)}
          aria-label={u.quickSearch}
        >
          <Search aria-hidden="true" size={14} />
          <span className="topbar-search-txt">{u.quickSearch}</span>
          <span className="topbar-kbd" aria-hidden="true" />
        </button>
        <Tooltip label={dark ? u.quickThemeLight : u.quickThemeDark} align="right">
          <button
            type="button"
            className="topbar-icon-btn"
            onClick={toggleTheme}
            aria-label={dark ? u.quickThemeLight : u.quickThemeDark}
          >
            {dark ? <Sun aria-hidden="true" size={16} /> : <Moon aria-hidden="true" size={16} />}
          </button>
        </Tooltip>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={u.quickSearch}
          onClick={close}
          className="cmd-backdrop"
        >
          <div className="card stack cmd-box" onClick={(e) => e.stopPropagation()}>
            <input
              ref={inputRef}
              className="in"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={u.quickPlaceholder}
              aria-label={u.quickPlaceholder}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, Math.max(0, entries.length - 1))); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
                else if (e.key === "Enter" && entries[idx]) { e.preventDefault(); go(entries[idx].href); }
              }}
            />
            {entries.length === 0 ? (
              <p className="hint" style={{ margin: "6px 4px" }}>{u.quickEmpty}</p>
            ) : (
              <ul className="stack cmd-list">
                {entries.map((e, i) => (
                  <li key={`${e.href}-${i}`}>
                    <button
                      type="button"
                      onClick={() => go(e.href)}
                      onMouseEnter={() => setIdx(i)}
                      className={`cmd-item${i === idx ? " active" : ""}`}
                    >
                      <span style={{ fontWeight: 600 }}>{e.label}</span>
                      {e.sub && <span className="hint" style={{ fontSize: 12 }}>{e.sub}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="hint" style={{ margin: 0, fontSize: 11 }}>{u.quickShortcutsHint}</p>
          </div>
        </div>
      )}
    </>
  );
}

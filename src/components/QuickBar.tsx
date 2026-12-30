"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Moon, Search, Sun } from "@/components/Icon";
import { Tooltip } from "./Inputs";
import { useDialog } from "./useDialog";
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
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        router.push("/propostas/nova");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const close = () => {
    setOpen(false);
    setQ("");
    setRes(null);
    setFailed(false);
    setIdx(0);
  };
  const box = useDialog<HTMLDivElement>(open, close);

  // Cada digitação cancela a busca anterior: resposta atrasada não sobrescreve a atual.
  useEffect(() => {
    if (!open || !q.trim()) return;
    const ctl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`, { signal: ctl.signal });
        if (!res.ok) throw new Error(String(res.status));
        setRes((await res.json()) as SearchResult);
        setFailed(false);
        setIdx(0);
      } catch {
        if (!ctl.signal.aborted) setFailed(true);
      }
    }, 180);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [open, q, attempt]);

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
          className="icon-btn search-btn"
          onClick={() => setOpen(true)}
          aria-label={u.quickSearch}
        >
          <Search size={20} />
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={u.quickSearch}
          onClick={close}
          className="cmd-backdrop"
        >
          <div ref={box} className="card stack cmd-box" onClick={(e) => e.stopPropagation()}>
            <input
              data-autofocus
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
            {failed && (
              <p className="hint" role="alert">{u.loadFailed} <button type="button" className="link" onClick={() => setAttempt((n) => n + 1)}>{u.retry}</button></p>
            )}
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

const THEME_EVENT = "edrin-theme";
const isDark = () => {
  const cur = document.documentElement.dataset.theme;
  return cur === "dark" || (!cur && window.matchMedia("(prefers-color-scheme: dark)").matches);
};
const watchTheme = (notify: () => void) => {
  window.addEventListener(THEME_EVENT, notify);
  return () => window.removeEventListener(THEME_EVENT, notify);
};

/** Alterna claro e escuro; sem escolha salva, o tema segue o sistema. */
export function ThemeToggle({ locale }: { locale: Locale }) {
  const u = tu(locale);
  const dark = useSyncExternalStore(watchTheme, isDark, () => false);
  const label = dark ? u.quickThemeLight : u.quickThemeDark;
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.cookie = `edrin_theme=${next}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
    window.dispatchEvent(new Event(THEME_EVENT));
  };
  return (
    <Tooltip label={label} align="right">
      <button type="button" className="icon-btn" onClick={toggle} aria-label={label}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
    </Tooltip>
  );
}

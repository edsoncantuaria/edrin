"use client";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { MorphIcon } from "morphicons/react";
import { Flag } from "./Flag";
import type { Locale } from "@/lib/types";

const OPTIONS: { locale: Locale; code: string; name: string }[] = [
  { locale: "pt-BR", code: "BR", name: "Português (Brasil)" },
  { locale: "en", code: "EN", name: "English (US)" },
];

/** Seletor de idioma da landing: botão compacto (bandeira atual + código) e menu próprio. */
export function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const current = OPTIONS.find((o) => o.locale === locale) ?? OPTIONS[0];
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <span ref={wrap} className="lang-wrap">
      <button
        type="button"
        className="btn btn-sm btn-ghost lang-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${current.code} — ${label}: ${current.name}`}
        title={current.name}
        onClick={() => setOpen(!open)}
      >
        <Flag locale={current.locale} />
        <span>{current.code}</span>
        <MorphIcon icon={open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} size={14} strokeWidth={2} reducedMotion="user" aria-hidden="true" className="lang-chev" />
      </button>
      {open && (
        <span role="menu" aria-label={label} className="lang-pop">
          {OPTIONS.map((o) => (
            <a
              key={o.locale}
              role="menuitemradio"
              aria-checked={o.locale === locale}
              href={`/api/lang?to=${o.locale}`}
              hrefLang={o.locale}
              lang={o.locale}
              className={`lang-opt${o.locale === locale ? " on" : ""}`}
            >
              <Flag locale={o.locale} />
              <span>{o.name}</span>
              {o.locale === locale && <Check aria-hidden="true" className="lang-check" />}
            </a>
          ))}
        </span>
      )}
    </span>
  );
}

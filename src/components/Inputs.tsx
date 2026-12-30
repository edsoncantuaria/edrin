"use client";
import { tu } from "@/lib/i18n-ui";
import { intlTag } from "@/lib/types";
import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ImagePlus, Minus, Plus, X } from "@/components/Icon";
import { formatQty, parseMoney, parseQty } from "@/lib/money";
import type { Locale } from "@/lib/types";

const fmtCents = (c: number, locale: Locale) => (c / 100).toLocaleString(intlTag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Campo de dinheiro: digita livre, normaliza ao sair. O estado do pai é sempre em centavos. */
export function MoneyInput({ cents, onChange, locale, id, label, field, invalid }: { cents: number; onChange: (c: number) => void; locale: Locale; id?: string; label?: string; field?: string; invalid?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? fmtCents(cents, locale);
  const setText = setDraft;
  return (
    <input id={id} aria-label={label} data-field={field} aria-invalid={invalid} className="in num" inputMode="decimal" value={text} style={{ textAlign: "right" }}
      onFocus={(e) => { setText(e.currentTarget.value); e.currentTarget.select(); }}
      onChange={(e) => { setText(e.target.value); const v = e.target.value.trim() === "" ? 0 : parseMoney(e.target.value); if (v !== null && v >= 0) onChange(v); }}
      onBlur={() => setDraft(null)} />
  );
}

export function QtyInput({ qtyH, onChange, label, id, field, invalid }: { qtyH: number; onChange: (q: number) => void; label: string; id?: string; field?: string; invalid?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? formatQty(qtyH);
  const setText = setDraft;
  return (
    <input id={id} aria-label={label} data-field={field} aria-invalid={invalid} className="in num" inputMode="decimal" value={text} style={{ textAlign: "right" }}
      onFocus={(e) => { setText(e.currentTarget.value); e.currentTarget.select(); }}
      onChange={(e) => { setText(e.target.value); const raw = e.target.value.trim(); const v = raw === "" ? 0 : (parseQty(raw) ?? (Number(raw.replace(",", ".")) === 0 ? 0 : null)); if (v !== null) onChange(v); }}
      onBlur={() => setDraft(null)} />
  );
}

/** Percentual em pontos-base (500 = 5%). */
export function PctInput({ bp, onChange, label, id }: { bp: number; onChange: (bp: number) => void; label: string; id?: string }) {
  const show = (b: number) => (b / 100).toString().replace(".", ",");
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? show(bp);
  const setText = setDraft;
  return (
    <input id={id} aria-label={label} className="in num" inputMode="decimal" value={text} style={{ textAlign: "right" }}
      onFocus={(e) => { setText(e.currentTarget.value); e.currentTarget.select(); }}
      onChange={(e) => { setText(e.target.value); const n = Number(e.target.value.replace(",", ".")); if (Number.isFinite(n) && n >= 0 && n <= 100) onChange(Math.round(n * 100)); }}
      onBlur={() => setDraft(null)} />
  );
}

/** Checkbox próprio (sem caixa nativa visível, foco visível, acessível por teclado). */
export function Checkbox({ id, checked, onChange, children, disabled, alignTop }: {
  id?: string; checked: boolean; onChange: (checked: boolean) => void; children?: React.ReactNode; disabled?: boolean; alignTop?: boolean;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <label htmlFor={inputId} className={`chk${alignTop ? " chk-top" : ""}${disabled ? " chk-dis" : ""}`}>
      <input
        id={inputId}
        type="checkbox"
        className="chk-native"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={`chk-box${checked ? " on" : ""}`} aria-hidden="true">
        {checked && <Check size={13} />}
      </span>
      {children ? <span className="chk-lbl">{children}</span> : null}
    </label>
  );
}

/** Tooltip próprio (substitui o atributo title= nativo). */
export function Tooltip({ label, children, align = "center" }: { label: string; children: React.ReactNode; align?: "center" | "right" | "left" }) {
  const id = useId();
  return (
    <span className={`tip-wrap tip-${align}`}>
      {children}
      <span id={id} role="tooltip" className="tip-bubble">{label}</span>
    </span>
  );
}

export type SelectOption = { value: string; label: string; icon?: React.ReactNode };

const CREATE = "__create";

/** Seletor próprio (listbox acessível): substitui o <select> nativo em todo o app. */
export function Select({ id, name, value, defaultValue, onChange, options, ariaLabel, invalid, field, style, placeholder, createLabel, onCreate }: {
  id?: string; name?: string; value?: string; defaultValue?: string; onChange?: (v: string) => void;
  options: SelectOption[]; ariaLabel?: string; invalid?: boolean; field?: string;
  style?: React.CSSProperties; placeholder?: string;
  createLabel?: string; onCreate?: () => void;
}) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === current);
  const items: SelectOption[] = onCreate ? [...options, { value: CREATE, label: createLabel ?? "+" }] : options;
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);
  useEffect(() => { if (open) listRef.current?.querySelector<HTMLElement>("[data-active='true']")?.scrollIntoView({ block: "nearest" }); }, [open, active]);
  const pick = (v: string) => {
    setOpen(false);
    wrap.current?.querySelector<HTMLButtonElement>("button")?.focus();
    if (v === CREATE) return onCreate?.();
    setInner(v);
    onChange?.(v);
  };
  const openList = () => {
    // Abre para cima quando não há espaço abaixo do campo.
    const box = wrap.current?.getBoundingClientRect();
    setUp(Boolean(box && window.innerHeight - box.bottom < 300 && box.top > window.innerHeight - box.bottom));
    setActive(Math.max(0, options.findIndex((o) => o.value === current)));
    setOpen(true);
  };
  return (
    <div ref={wrap} className="sel-wrap" style={style}>
      {name && <input type="hidden" name={name} value={current} />}
      <button type="button" id={id} data-field={field} aria-label={ariaLabel ? `${ariaLabel}: ${selected?.label ?? placeholder ?? ""}` : undefined} data-invalid={invalid || undefined}
        aria-haspopup="listbox" aria-expanded={open} className="in sel-btn"
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!open) openList(); else setActive((a) => Math.min(items.length - 1, Math.max(0, a + (e.key === "ArrowDown" ? 1 : -1)))); }
          else if (open && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); const o = items[active]; if (o) pick(o.value); }
          else if (open && e.key === "Escape") { e.preventDefault(); setOpen(false); }
          else if (open && e.key === "Home") { e.preventDefault(); setActive(0); }
          else if (open && e.key === "End") { e.preventDefault(); setActive(items.length - 1); }
        }}>
        <span className={`sel-main${selected ? "" : " sel-placeholder"}`}>{selected?.icon}{selected?.label ?? placeholder ?? ""}</span>
        <ChevronDown aria-hidden="true" className={`sel-chev${open ? " open" : ""}`} />
      </button>
      {open && (
        <div ref={listRef} role="listbox" aria-label={ariaLabel} className={`sel-pop${up ? " up" : ""}`}>
          {items.map((o, i) => (
            <button type="button" key={o.value} role="option" aria-selected={o.value === current} data-active={i === active}
              className={`sel-opt${i === active ? " active" : ""}${o.value === CREATE ? " sel-create" : ""}`} onMouseEnter={() => setActive(i)} onClick={() => pick(o.value)}>
              <span className="sel-main">{o.icon}{o.label}</span>{o.value === current && <Check aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** Calendário próprio: substitui o input type=date nativo. Valor em yyyy-mm-dd. */
export function DateField({ id, value, onChange, locale, required, ariaLabel }: {
  id?: string; value: string; onChange: (v: string) => void; locale: Locale; required?: boolean; ariaLabel?: string;
}) {
  const u = tu(locale);
  const tag = intlTag(locale);
  const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.test(value) ? value.split("-").map(Number) : null;
  const today = new Date();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => parsed ? { y: parsed[0], m: parsed[1] - 1 } : { y: today.getFullYear(), m: today.getMonth() });
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);
  const first = new Date(view.y, view.m, 1).getDay();
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const label = parsed ? new Date(parsed[0], parsed[1] - 1, parsed[2]).toLocaleDateString(locale === "en" ? "en-US" : tag, { day: "2-digit", month: "2-digit", year: "numeric" }) : u.pickDate;
  const monthTitle = new Date(view.y, view.m, 1).toLocaleDateString(tag, { month: "long", year: "numeric" });
  // 7 de janeiro de 2024 foi um domingo: base para os nomes curtos da semana.
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + i).toLocaleDateString(tag, { weekday: "narrow" }));
  const move = (delta: number) => setView((v) => { const d = new Date(v.y, v.m + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  return (
    <div ref={wrap} className="sel-wrap">
      <button type="button" id={id} aria-label={ariaLabel ? `${ariaLabel}: ${label}` : label} aria-haspopup="dialog" aria-expanded={open} className="in sel-btn"
        onClick={() => { if (parsed) setView({ y: parsed[0], m: parsed[1] - 1 }); setOpen(!open); }}
        onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
        <span className={parsed ? "num" : "sel-placeholder"}>{label}</span>
        <CalendarDays aria-hidden="true" className="sel-chev" />
      </button>
      {open && (
        <div role="dialog" aria-label={ariaLabel ?? label} className="cal-pop" onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); wrap.current?.querySelector<HTMLButtonElement>("button")?.focus(); } }}>
          <div className="cal-head">
            <button type="button" className="cal-nav" aria-label={u.prevMonth} onClick={() => move(-1)}><ChevronLeft aria-hidden="true" /></button>
            <b>{monthTitle}</b>
            <button type="button" className="cal-nav" aria-label={u.nextMonth} onClick={() => move(1)}><ChevronRight aria-hidden="true" /></button>
          </div>
          <div className="cal-grid" aria-hidden="true">{weekdays.map((d, i) => <span key={i} className="cal-dow">{d}</span>)}</div>
          <div className="cal-grid">
            {Array.from({ length: first }, (_, i) => <span key={`e${i}`} />)}
            {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
              const v = iso(view.y, view.m, d);
              const isToday = v === iso(today.getFullYear(), today.getMonth(), today.getDate());
              return (
                <button type="button" key={d} aria-pressed={v === value} aria-label={v}
                  className={`cal-day num${v === value ? " sel" : ""}${isToday ? " today" : ""}`}
                  onClick={() => { onChange(v); setOpen(false); wrap.current?.querySelector<HTMLButtonElement>("button")?.focus(); }}>{d}</button>
              );
            })}
          </div>
          <div className="cal-foot">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => { onChange(iso(today.getFullYear(), today.getMonth(), today.getDate())); setOpen(false); }}>{u.today}</button>
            {!required && value && <button type="button" className="btn btn-sm btn-ghost" onClick={() => { onChange(""); setOpen(false); }}>{u.clear}</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Inteiro com steppers próprios: substitui o spinner do input type=number. */
export function IntInput({ id, value, min, max, onChange, ariaLabel }: {
  id?: string; value: number; min: number; max: number; onChange: (n: number) => void; ariaLabel?: string;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.floor(n) || min));
  return (
    <div className="int-wrap">
      <button type="button" className="int-step" aria-label="-" disabled={value <= min} onClick={() => onChange(clamp(value - 1))}><Minus aria-hidden="true" /></button>
      <input id={id} aria-label={ariaLabel} className="in num int-in" inputMode="numeric" value={value}
        onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); if (e.target.value.trim() !== "") onChange(clamp(n)); }}
        onBlur={(e) => { if (e.target.value.trim() === "") onChange(min); }} />
      <button type="button" className="int-step" aria-label="+" disabled={value >= max} onClick={() => onChange(clamp(value + 1))}><Plus aria-hidden="true" /></button>
    </div>
  );
}

/** Foto de entidade visual: botão próprio, preview e redução no navegador (máx. 512px, JPEG). */
export function PhotoField({ value, onChange, locale, label }: {
  value: string; onChange: (v: string) => void; locale: Locale; label: string;
}) {
  const u = tu(locale);
  const input = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState("");
  async function pick(file: File) {
    setErr("");
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) { setErr(u.imageLimit); return; }
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const scale = Math.min(1, 512 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      onChange(canvas.toDataURL("image/jpeg", 0.85));
    } catch { setErr(u.imageUnreadable); }
    finally { URL.revokeObjectURL(url); }
  }
  return (
    <div className="f">
      <span className="lbl">{label}</span>
      <div className="row" style={{ alignItems: "center", gap: 12 }}>
        <span className="photo-prev">{value ? <img src={value} alt={label} /> : <ImagePlus aria-hidden="true" />}</span>
        <div className="stack" style={{ gap: 6 }}>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={() => input.current?.click()}>{value ? u.changePhoto : u.addPhoto}</button>
            {value && <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange("")}><X aria-hidden="true" />{u.removePhoto}</button>}
          </div>
          {err && <span className="err" role="alert">{err}</span>}
        </div>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label={label}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ""; }} />
      </div>
    </div>
  );
}

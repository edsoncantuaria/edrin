"use client";
import { useRef, useState } from "react";
import { Check } from "@/components/Icon";
import { landing } from "@/lib/landing";
import { calculateData, formatMoney } from "@/lib/money";
import { defaultCurrency, type Locale, type ProposalData } from "@/lib/types";

const PRICES: Record<"USD" | "BRL", [number, number, number]> = { USD: [180000, 320000, 70000], BRL: [240000, 420000, 90000] };
const CLIENTS: Record<Locale, [string, string]> = {
  en: ["Claire Bennett", "Daniel Brooks"],
  "pt-BR": ["Marina Duarte", "Caio Pardal"],
  es: ["Lucía Ferrer", "Mateo Rivas"],
};

/** Formulário em duas vias: a branca é de quem emite, a lilás é a cópia do cliente. */
export function DuasVias({ locale }: { locale: Locale }) {
  const c = landing[locale].demo;
  const currency = defaultCurrency(locale);
  const [tab, setTab] = useState(0);
  const [pointer, setPointer] = useState(false);
  const [client, setClient] = useState(0);
  const [picked, setPicked] = useState([true, true, false]);
  const [discount, setDiscount] = useState(5);
  const [tax, setTax] = useState(0);
  const [installments, setInstallments] = useState(2);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const data: ProposalData = {
    title: c.proposal, context: "", objectives: "", approach: "", scope: "", deliverables: "", outOfScope: "", assumptions: "",
    phases: [], paymentNote: "", clauses: [], nextSteps: "", showAbout: true, terms: "",
    items: c.catalog.flatMap((name, i) => (picked[i] ? [{ name, description: "", unit: c.unit, group: "", optional: false, qtyH: 100, priceCents: PRICES[currency][i] }] : [])),
    discount: discount > 0 ? { type: "pct", bp: discount * 100 } : { type: "none" },
    tax: { bp: tax * 100, mode: "added" }, installments, entry: { type: "none" }, validityDays: 15,
    lang: locale, currency, palette: "papel",
  };
  const calc = calculateData(data);
  const money = (cents: number) => formatMoney(cents, locale, currency);

  const select = (next: number, byPointer: boolean) => {
    setPointer(byPointer);
    setTab(next);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (tab + step + 4) % 4;
    select(next, false);
    tabs.current[next]?.focus();
  };
  const toggle = (i: number) => setPicked((prev) => {
    const next = prev.map((on, j) => (j === i ? !on : on));
    return next.some(Boolean) ? next : prev;
  });
  const choices = (label: string, values: number[], value: number, set: (n: number) => void, suffix: string) => (
    <fieldset className="via-field">
      <legend>{label}</legend>
      <div className="via-choices">
        {values.map((v) => (
          <button key={v} type="button" className="via-choice num" aria-pressed={value === v} onClick={() => set(v)}>{v}{suffix}</button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <figure className="vias" aria-label={c.label}>
      <div className="vias-block">
        <div className="via-white">
          <div className="via-tabs" role="tablist" aria-label={c.label} onKeyDown={onKey}>
            {c.tabs.map((name, i) => (
              <button key={name} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`via-tab-${i}`} aria-controls="via-panel"
                aria-selected={tab === i} tabIndex={tab === i ? 0 : -1} onClick={(e) => select(i, e.detail > 0)}>{name}</button>
            ))}
          </div>
          <div className="via-cols" role="tabpanel" id="via-panel" aria-labelledby={`via-tab-${tab}`}>
            <div className="via-controls">
              <fieldset className="via-field">
                <legend>{c.client}</legend>
                <div className="via-choices">
                  {CLIENTS[locale].map((name, i) => (
                    <button key={name} type="button" className="via-choice" aria-pressed={client === i} onClick={() => setClient(i)}>{name}</button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="via-field">
                <legend>{c.items}</legend>
                <div className="via-items">
                  {c.catalog.map((name, i) => (
                    <button key={name} type="button" className="via-item" aria-pressed={picked[i]} onClick={() => toggle(i)}>
                      <span className="via-check" aria-hidden="true">{picked[i] && <Check size={16} />}</span>
                      <span>{name}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
              {choices(c.discount, [0, 5, 10], discount, setDiscount, "%")}
            </div>
            <div className="via-sheet">
              <p className="via-issuer"><b>{c.sample}</b><span>{c.issuer}</span></p>
              <p className="via-title">{c.proposal}</p>
              <ul className="via-lines">
                {data.items.map((it, i) => <li key={it.name}><span>{it.name}</span><b className="num">{money(calc.lines[i]?.totalCents ?? 0)}</b></li>)}
              </ul>
              <dl className="via-totals num">
                <div><dt>{c.subtotal}</dt><dd>{money(calc.subtotalCents)}</dd></div>
                {calc.discountCents > 0 && <div><dt>{c.discount} {discount}%</dt><dd>− {money(calc.discountCents)}</dd></div>}
                {calc.taxCents > 0 && <div><dt>{c.tax} {tax}%</dt><dd>+ {money(calc.taxCents)}</dd></div>}
                <div className="via-grand"><dt>{c.total}</dt><dd data-testid="landing-demo-total">{money(calc.totalCents)}</dd></div>
              </dl>
              <div className="via-extra">
                {choices(c.tax, [0, 5], tax, setTax, "%")}
                {choices(c.installments, [1, 2, 3], installments, setInstallments, "×")}
              </div>
              {tab === 1 && <p className="via-note">{c.linkNote}</p>}
              {tab === 2 && <p className="via-note">{c.signNote}</p>}
              {tab === 3 && (
                <ul className="via-lines via-charges num">
                  {calc.installments.map((amount, i) => (
                    <li key={i}><span>{c.installment(i + 1, calc.installments.length)} · {c.due((i + 1) * 30)}</span><b>{money(amount)}</b></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
        <div className="via-tear" aria-hidden="true" />
        <div key={tab} className={`via-copy${pointer ? " an1" : ""}`} aria-live="polite">
          <p className="via-copy-tag">{c.copy}</p>
          <dl className="num">
            <div><dt>{c.client}</dt><dd>{CLIENTS[locale][client]}</dd></div>
            <div><dt>{c.total}</dt><dd>{money(calc.totalCents)}</dd></div>
            <div><dt>{c.installments}</dt><dd>{c.each(calc.installments.length, money(calc.installments[0] ?? 0))}</dd></div>
          </dl>
          <p className="via-state">{c.states[tab]}</p>
        </div>
      </div>
      <figcaption>{c.caption}</figcaption>
    </figure>
  );
}

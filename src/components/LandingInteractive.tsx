"use client";
import { useMemo, useState } from "react";
import { Check, CheckCircle2, FileCheck2, FileText, Link2, Receipt, ShieldCheck } from "lucide-react";
import { calculateData, formatMoney } from "@/lib/money";
import type { Locale, ProposalData } from "@/lib/types";

type Stage = 0 | 1 | 2 | 3;

type SampleItem = {
  id: string;
  namePt: string;
  nameEn: string;
  pricePt: number;
  priceEn: number;
  optional?: boolean;
};

const ITEMS: SampleItem[] = [
  { id: "arch", namePt: "Arquitetura e protótipo", nameEn: "Architecture & prototype", pricePt: 240000, priceEn: 180000 },
  { id: "build", namePt: "Desenvolvimento completo", nameEn: "Full web build", pricePt: 420000, priceEn: 320000 },
  { id: "care", namePt: "Otimização SEO (opcional)", nameEn: "SEO setup (optional)", pricePt: 90000, priceEn: 70000, optional: true },
];

const CLIENTS = [
  { id: "horizonte", pt: "Marina Duarte · Ateliê Horizonte", en: "Claire Bennett · Harbor Studio" },
  { id: "norte", pt: "Caio Pardal · Oficina Norte", en: "Daniel Brooks · Maple Roasters" },
];

export function LandingInteractive({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const currency = en ? "USD" : "BRL";
  const [stage, setStage] = useState<Stage>(0);
  const [clientIdx, setClientIdx] = useState(0);
  const [enabled, setEnabled] = useState<Record<string, boolean>>({ arch: true, build: true, care: false });
  const [discountPct, setDiscountPct] = useState(5);
  const [taxPct, setTaxPct] = useState(0);
  const [installments, setInstallments] = useState(2);

  const proposalData: ProposalData = useMemo(
    () => ({
      title: en ? "Website redesign & CMS" : "Redesenho do site institucional",
      context: "",
      objectives: "",
      approach: "",
      scope: "",
      deliverables: "",
      outOfScope: "",
      assumptions: "",
      phases: [],
      paymentNote: "",
      clauses: [],
      nextSteps: "",
      showAbout: true,
      items: ITEMS.filter((it) => enabled[it.id]).map((it) => ({
        name: en ? it.nameEn : it.namePt,
        description: "",
        unit: en ? "project" : "projeto",
        group: "",
        optional: false,
        qtyH: 100,
        priceCents: en ? it.priceEn : it.pricePt,
      })),
      discount: discountPct > 0 ? { type: "pct", bp: discountPct * 100 } : { type: "none" },
      tax: { bp: taxPct * 100, mode: "added" },
      installments,
      entry: { type: "none" },
      validityDays: 15,
      lang: locale,
      currency,
      palette: "papel",
      terms: "",
    }),
    [en, enabled, discountPct, taxPct, installments, locale, currency],
  );

  const calc = useMemo(() => calculateData(proposalData), [proposalData]);
  const money = (c: number) => formatMoney(c, locale, currency);
  const clientName = en ? CLIENTS[clientIdx].en : CLIENTS[clientIdx].pt;

  const stages = en
    ? [
        { id: 0 as Stage, label: "1. Build sheet", icon: FileText },
        { id: 1 as Stage, label: "2. Client link", icon: Link2 },
        { id: 2 as Stage, label: "3. E-signature", icon: FileCheck2 },
        { id: 3 as Stage, label: "4. Installments", icon: Receipt },
      ]
    : [
        { id: 0 as Stage, label: "1. Montar folha", icon: FileText },
        { id: 1 as Stage, label: "2. Link do cliente", icon: Link2 },
        { id: 2 as Stage, label: "3. Aceite", icon: FileCheck2 },
        { id: 3 as Stage, label: "4. Cobranças", icon: Receipt },
      ];

  function toggleItem(id: string) {
    setEnabled((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  }

  return (
    <div className="desk-demo" aria-label={en ? "Interactive proposal example" : "Exemplo interativo de proposta"}>
      <div className="desk-bar">
        <span className="desk-badge">{en ? "Interactive example · real calculation" : "Exemplo interativo · cálculo real"}</span>
        <div className="desk-steps" role="tablist" aria-label={en ? "Proposal lifecycle" : "Etapas da proposta"}>
          {stages.map((s) => {
            const Icon = s.icon;
            const active = stage === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`desk-step${active ? " on" : ""}`}
                onClick={() => setStage(s.id)}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="desk-rail" aria-hidden="true">
        <span className="desk-rail-fill" style={{ transform: `scaleX(${(stage + 1) / 4})` }} />
      </div>

      <div className="desk-grid">
        <div className="desk-controls">
          <div className="desk-ctrl-group">
            <span className="desk-lbl">{en ? "Client" : "Cliente"}</span>
            <div className="desk-pills">
              {CLIENTS.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  className={`desk-opt${clientIdx === idx ? " on" : ""}`}
                  aria-pressed={clientIdx === idx}
                  onClick={() => setClientIdx(idx)}
                >
                  {en ? c.en.split(" · ")[0] : c.pt.split(" · ")[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="desk-ctrl-group">
            <span className="desk-lbl">{en ? "Items on sheet" : "Itens da folha"}</span>
            <div className="desk-items">
              {ITEMS.map((it) => {
                const on = !!enabled[it.id];
                return (
                  <button
                    key={it.id}
                    type="button"
                    className={`desk-item-btn${on ? " on" : ""}`}
                    aria-pressed={on}
                    onClick={() => toggleItem(it.id)}
                  >
                    <span className={`desk-chk${on ? " on" : ""}`} aria-hidden="true">
                      {on && <Check size={12} strokeWidth={2.5} />}
                    </span>
                    <span className="desk-item-name">{en ? it.nameEn : it.namePt}</span>
                    <span className="num desk-item-val">{money(en ? it.priceEn : it.pricePt)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="desk-ctrl-row">
            <div className="desk-ctrl-group">
              <span className="desk-lbl">{en ? "Discount" : "Desconto"}</span>
              <div className="desk-pills">
                {[0, 5, 10].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    className={`desk-opt num${discountPct === pct ? " on" : ""}`}
                    aria-pressed={discountPct === pct}
                    onClick={() => setDiscountPct(pct)}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
            <div className="desk-ctrl-group">
              <span className="desk-lbl">{en ? "Tax" : "Imposto"}</span>
              <div className="desk-pills">
                {[0, 5].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    className={`desk-opt num${taxPct === pct ? " on" : ""}`}
                    aria-pressed={taxPct === pct}
                    onClick={() => setTaxPct(pct)}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
            <div className="desk-ctrl-group">
              <span className="desk-lbl">{en ? "Installments" : "Parcelas"}</span>
              <div className="desk-pills">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`desk-opt num${installments === n ? " on" : ""}`}
                    aria-pressed={installments === n}
                    onClick={() => setInstallments(n)}
                  >
                    {n}×
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="desk-sheet" role="tabpanel">
          <div className="desk-sheet-top">
            <div>
              <span className="desk-sheet-meta num">#014 · v1 · {en ? "A4 PDF" : "PDF A4"}</span>
              <h3 className="desk-sheet-title">{proposalData.title}</h3>
              <p className="desk-sheet-client">{clientName}</p>
            </div>
            <span className={`desk-status st-${stage}`}>
              {stage === 0 && (en ? "Draft" : "Rascunho")}
              {stage === 1 && (en ? "Viewed" : "Vista")}
              {stage === 2 && (en ? "Accepted" : "Aceita")}
              {stage === 3 && (en ? "Billed" : "Cobranças geradas")}
            </span>
          </div>

          <ul className="desk-sheet-lines">
            {proposalData.items.map((it, idx) => (
              <li key={idx}>
                <span>{it.name}</span>
                <b className="num">{money(calc.lines[idx]?.totalCents ?? 0)}</b>
              </li>
            ))}
          </ul>

          <div className="desk-sheet-totals num">
            <div><span>{en ? "Subtotal" : "Subtotal"}</span><span>{money(calc.subtotalCents)}</span></div>
            {calc.discountCents > 0 && <div><span>{en ? `Discount (${discountPct}%)` : `Desconto (${discountPct}%)`}</span><span>− {money(calc.discountCents)}</span></div>}
            {calc.taxCents > 0 && <div><span>{en ? `Tax (${taxPct}%)` : `Imposto (${taxPct}%)`}</span><span>+ {money(calc.taxCents)}</span></div>}
            <div className="desk-sheet-grand">
              <span>{en ? "Total" : "Total"}</span>
              <b data-testid="landing-demo-total">{money(calc.totalCents)}</b>
            </div>
          </div>

          <div className={`desk-stage-card st-${stage}`} key={stage}>
            {stage === 0 && (
              <div className="desk-stage-row">
                <span>{en ? `${installments} installment(s) of ${money(calc.installments[0] ?? 0)} · valid 15 days` : `${installments} parcela(s) de ${money(calc.installments[0] ?? 0)} · validade de 15 dias`}</span>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setStage(1)}>
                  {en ? "Simulate client link" : "Simular link"}
                </button>
              </div>
            )}
            {stage === 1 && (
              <div className="desk-stage-row">
                <span>{en ? "Client opens the link with no account. Version 1 locks automatically." : "Cliente abre o link sem conta. A versão 1 trava automaticamente."}</span>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setStage(2)}>
                  {en ? "Simulate acceptance" : "Simular aceite"}
                </button>
              </div>
            )}
            {stage === 2 && (
              <div className="desk-stage-row">
                <span className="desk-seal">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>{en ? "Accepted with 6-digit email code & Ed25519 seal" : "Aceite registrado com código por e-mail e selo Ed25519"}</span>
                </span>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setStage(3)}>
                  {en ? "View charges" : "Ver cobranças"}
                </button>
              </div>
            )}
            {stage === 3 && (
              <div className="desk-charges">
                <div className="desk-charges-head">
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <b>{en ? "Installment charges created automatically" : "Cobranças das parcelas criadas automaticamente"}</b>
                </div>
                <ul className="desk-charges-list num">
                  {calc.installments.map((amt, i) => (
                    <li key={i}>
                      <span>{en ? `Installment ${i + 1}/${calc.installments.length}` : `Parcela ${i + 1}/${calc.installments.length}`}</span>
                      <span>{en ? `Due in ${(i + 1) * 30}d` : `Vence em ${(i + 1) * 30}d`}</span>
                      <b>{money(amt)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingFaq({ items }: { items: { q: string; a: string }[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="faq">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        const panelId = `faq-panel-${idx}`;
        return (
          <div key={item.q} className={`faq-item${isOpen ? " open" : ""}`}>
            <button
              type="button"
              className="faq-q"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenIdx(isOpen ? null : idx)}
            >
              <span>{item.q}</span>
              <span className="faq-plus" aria-hidden="true">{isOpen ? "−" : "+"}</span>
            </button>
            {isOpen && (
              <div id={panelId} className="faq-a">
                <p>{item.a}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

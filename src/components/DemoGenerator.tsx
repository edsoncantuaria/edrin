"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Download, Plus, Trash2 } from "@/components/Icon";
import { IntInput, MoneyInput, PhotoField, QtyInput, Select } from "@/components/Inputs";
import { PdfPreview, buildPdf } from "@/components/PdfPreview";
import { demoDoc, demoFileName, demoProblems, exampleDemo, pushRecent, type DemoRecent, type DemoState } from "@/lib/demo";
import { tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { calculateData, formatMoney } from "@/lib/money";
import { defaultCurrency, type Locale, type ProposalData } from "@/lib/types";

const RECENT_KEY = "edrin-demo-recent";
let recentCache: DemoRecent[] = [];
let recentRaw: string | null = null;
function readRecent(): DemoRecent[] {
  try {
    const raw = sessionStorage.getItem(RECENT_KEY);
    if (raw !== recentRaw) { recentRaw = raw; recentCache = raw ? (JSON.parse(raw) as DemoRecent[]) : []; }
  } catch { recentCache = []; }
  return recentCache;
}
const EMPTY_RECENT: DemoRecent[] = [];
const readRecentServer = (): DemoRecent[] => EMPTY_RECENT;
const subscribeRecent = () => () => {};


/** Gerador público: formulário + prévia do PDF real + baixar, sem conta e sem sair do navegador. */
export function DemoGenerator({ locale }: { locale: Locale }) {
  const t = tr(locale);
  const u = tu(locale);
  const [s, setS] = useState<DemoState>(() => exampleDemo(locale));
  const [recentLocal, setRecent] = useState<DemoRecent[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);

  // Recentes guardados na sessão do navegador (lidos sem efeito; no servidor, lista vazia).
  const stored = useSyncExternalStore(subscribeRecent, readRecent, readRecentServer);
  const recent = recentLocal ?? stored;

  const problems = demoProblems(s);
  const doc = useMemo(() => demoDoc(s), [s]);
  const calc = calculateData(s.data);
  const set = (patch: Partial<DemoState>) => { setS((v) => ({ ...v, ...patch })); setDone(false); };
  const setData = (patch: Partial<ProposalData>) => set({ data: { ...s.data, ...patch } });
  const setItem = (i: number, patch: Partial<ProposalData["items"][number]>) =>
    setData({ items: s.data.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });

  async function download() {
    if (problems.length || busy) return;
    setBusy(true); setFailed(false);
    try {
      const blob = await buildPdf(demoDoc(s));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = demoFileName(s);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      const next = pushRecent(recent, { at: new Date().toISOString(), state: s });
      setRecent(next);
      try { sessionStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* idem */ }
      setDone(true);
    } catch (e) {
      console.error(e);
      setFailed(true);
    } finally { setBusy(false); }
  }

  const problemText: Record<string, string> = {
    issuer: u.demoProbIssuer, client: u.demoProbClient, title: u.demoProbTitle,
    items: u.demoProbItems, itemName: u.demoProbItemName, itemPrice: u.demoProbItemPrice,
  };

  return (
    <div className="editor">
      <div className="editor-col">
        <section className="card stack" aria-label={u.demoWho}>
          <div className="grid2">
            <div className="f"><label htmlFor="demo-issuer">{t.issuerName}</label>
              <input id="demo-issuer" className="in" value={s.issuerName} maxLength={120} onChange={(e) => set({ issuerName: e.target.value })} /></div>
            <div className="f"><label htmlFor="demo-issuer-email">{t.issuerEmail}</label>
              <input id="demo-issuer-email" className="in" type="email" value={s.issuerEmail} maxLength={160} onChange={(e) => set({ issuerEmail: e.target.value })} /></div>
            <div className="f"><label htmlFor="demo-client">{u.demoClient}</label>
              <input id="demo-client" className="in" value={s.clientName} maxLength={120} onChange={(e) => set({ clientName: e.target.value })} /></div>
            <div className="f"><label htmlFor="demo-company">{u.colCompany}</label>
              <input id="demo-company" className="in" value={s.clientCompany} maxLength={120} onChange={(e) => set({ clientCompany: e.target.value })} /></div>
          </div>
          <PhotoField value={s.logo} onChange={(logo) => set({ logo })} locale={locale} label={u.demoLogo} />
        </section>

        <section className="card stack">
          <div className="f"><label htmlFor="demo-title">{t.proposalTitle}</label>
            <input id="demo-title" className="in" value={s.data.title} maxLength={200} onChange={(e) => setData({ title: e.target.value })} /></div>
          <div className="f"><label htmlFor="demo-scope">{t.scope}</label>
            <textarea id="demo-scope" className="in" rows={4} value={s.data.scope} maxLength={8000} onChange={(e) => setData({ scope: e.target.value })} /></div>
        </section>

        <section className="card stack" aria-label={t.items}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <b>{t.items}</b>
            <button type="button" className="btn btn-sm" onClick={() => setData({ items: [...s.data.items, { name: "", description: "", unit: "", group: "", optional: false, qtyH: 100, priceCents: 0 }] })}>
              <Plus aria-hidden="true" />{u.demoAddItem}
            </button>
          </div>
          {s.data.items.map((it, i) => (
            <div className="itemrow" key={i}>
              <div className="f"><label htmlFor={`demo-item-${i}`}>{t.itemName} {i + 1}</label>
                <input id={`demo-item-${i}`} className="in" value={it.name} maxLength={200} onChange={(e) => setItem(i, { name: e.target.value })} /></div>
              <div className="f"><label htmlFor={`demo-item-desc-${i}`}>{u.colDescription}</label>
                <input id={`demo-item-desc-${i}`} className="in" value={it.description} maxLength={1000} onChange={(e) => setItem(i, { description: e.target.value })} /></div>
              <div className="grid3">
                <div className="f"><span className="lbl">{u.demoQty}</span>
                  <QtyInput qtyH={it.qtyH} label={`${u.demoQty} ${i + 1}`} onChange={(qtyH) => setItem(i, { qtyH })} /></div>
                <div className="f"><span className="lbl">{u.colPrice}</span>
                  <MoneyInput cents={it.priceCents} locale={locale} label={`${u.colPrice} ${i + 1}`} onChange={(priceCents) => setItem(i, { priceCents })} /></div>
                <div className="f"><span className="lbl">{t.total}</span>
                  <span className="num" style={{ alignSelf: "center", fontWeight: 700 }}>{formatMoney(calc.lines[i]?.totalCents ?? 0, s.data.lang, s.data.currency)}</span></div>
              </div>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-sm btn-ghost" aria-label={`${u.demoRemoveItem} ${i + 1}`}
                  onClick={() => setData({ items: s.data.items.filter((_, j) => j !== i) })}>
                  <Trash2 aria-hidden="true" />{u.demoRemoveItem}
                </button>
              </div>
            </div>
          ))}
          <div className="totals">
            <div className="grand"><span>{t.totalLabel}</span><span className="num">{formatMoney(calc.totalCents, s.data.lang, s.data.currency)}</span></div>
            {s.data.installments > 1 && <div><span>{t.installments}</span><span className="num">{t.perInstallment(s.data.installments, formatMoney(Math.round(calc.totalCents / s.data.installments), s.data.lang, s.data.currency))}</span></div>}
          </div>
        </section>

        <section className="card stack" aria-label={t.conditionsSection}>
          <div className="grid3">
            <div className="f"><label htmlFor="demo-validity">{u.demoValidity}</label>
              <IntInput id="demo-validity" value={s.data.validityDays} min={1} max={365} ariaLabel={u.demoValidity} onChange={(validityDays) => setData({ validityDays })} /></div>
            <div className="f"><label htmlFor="demo-installments">{t.installments}</label>
              <IntInput id="demo-installments" value={s.data.installments} min={1} max={48} ariaLabel={t.installments} onChange={(installments) => setData({ installments })} /></div>
            <div className="f"><span className="lbl">{t.entry}</span>
              <Select ariaLabel={t.entry} value={s.data.entry.type === "pct" ? "half" : "none"}
                options={[{ value: "none", label: t.entryNone }, { value: "half", label: u.demoEntryHalf }]}
                onChange={(v) => setData({ entry: v === "half" ? { type: "pct", bp: 5000 } : { type: "none" } })} /></div>
          </div>
          <div className="f"><label htmlFor="demo-terms">{t.terms}</label>
            <textarea id="demo-terms" className="in" rows={3} value={s.data.terms} maxLength={8000} onChange={(e) => setData({ terms: e.target.value })} /></div>
          <div className="grid2">
            <div className="f"><span className="lbl">{t.language}</span>
              <Select ariaLabel={t.language} value={s.data.lang}
                options={[{ value: "pt-BR", label: "Português" }, { value: "en", label: "English" }, { value: "es", label: "Español" }]}
                onChange={(v) => { const lang = v as Locale; setData({ lang, currency: defaultCurrency(lang) }); }} /></div>
            <div className="f"><span className="lbl">{t.palette}</span>
              <Select ariaLabel={t.palette} value={s.data.palette}
                options={[{ value: "papel", label: t.paletteMain }, { value: "tinta", label: t.paletteDark }]}
                onChange={(v) => setData({ palette: v as ProposalData["palette"] })} /></div>
          </div>
        </section>

        {problems.length > 0 && (
          <div className="banner" role="alert">
            <b>{u.demoProbHead}</b>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{problems.map((p) => <li key={p}>{problemText[p]}</li>)}</ul>
          </div>
        )}
        {failed && <p className="err" role="alert">{t.previewError}</p>}
        {done && <p className="hint" role="status">{u.demoDone}</p>}
        <button type="button" className="btn btn-primary btn-block" disabled={problems.length > 0 || busy} onClick={download}>
          <Download aria-hidden="true" />{busy ? t.previewLoading : t.downloadPdf}
        </button>
        <p className="hint">{u.demoAccountHint} <Link href="/criar-conta">{u.demoAccountCta}</Link></p>

        {recent.length > 0 && (
          <section className="card stack" aria-label={u.demoRecent}>
            <b>{u.demoRecent}</b>
            {recent.map((r, i) => (
              <div className="row" key={`${r.at}-${i}`} style={{ justifyContent: "space-between" }}>
                <span>{r.state.data.title} · {r.state.clientCompany || r.state.clientName}</span>
                <button type="button" className="btn btn-sm" onClick={() => setS(r.state)}>{u.demoRestore}</button>
              </div>
            ))}
          </section>
        )}
      </div>

      <PdfPreview doc={doc} locale={locale} />
    </div>
  );
}

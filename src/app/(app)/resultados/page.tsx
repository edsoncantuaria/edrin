import Link from "next/link";
import { BarChart3, Download, Plus } from "@/components/Icon";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/http";
import { tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { formatMoney } from "@/lib/money";
import { sentCurrencies, report } from "@/lib/service/insights";
import { chargeSummary } from "@/lib/service/charges";
import { defaultCurrency } from "@/lib/types";

export async function generateMetadata() {
  return { title: tr((await requireSession()).locale).resultsTitle };
}

const PERIODS = [30, 90, 365, 0] as const;

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="card stack" style={{ gap: 2 }}><span className="lbl">{label}</span><span className="big num">{value}</span>{hint && <span className="hint">{hint}</span>}</div>;
}

export default async function Results({ searchParams }: { searchParams: Promise<{ period?: string; moeda?: string; aba?: string }> }) {
  const s = await requireSession();
  const t = tr(s.locale);
  const u = tu(s.locale);
  const sp = await searchParams;
  const tab = sp.aba === "relatorio" ? "relatorio" : "resumo";
  const raw = Number(sp.period ?? "90");
  const days = (PERIODS as readonly number[]).includes(raw) ? raw : 90;
  const used = sentCurrencies(getDb(), s.workspaceId);
  const cur = sp.moeda === "USD" || sp.moeda === "BRL" ? sp.moeda : used.includes(defaultCurrency(s.locale)) || used.length === 0 ? defaultCurrency(s.locale) : used[0];
  const r = report(getDb(), s.workspaceId, days, cur);
  const cs = chargeSummary(getDb(), s.workspaceId, cur);
  const hasCharges = cs.paidCount + cs.openCount + cs.overdueCount > 0;
  const money = (c: number) => formatMoney(c, s.locale, cur);
  const label = (d: number) => (d === 30 ? u.rep30 : d === 90 ? u.rep90 : d === 365 ? u.rep365 : u.repAll);
  const maxMonth = Math.max(1, ...r.byMonth.map((m) => m.wonCents));
  const maxItem = Math.max(1, ...r.topItems.map((i) => i.cents));
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="page-head">
        <h1>{t.resultsTitle}</h1>
        <div className="row no-print">
          <a className="btn" href={`/api/report?period=${days}&moeda=${cur}`}><Download aria-hidden="true" />{u.repExport}</a>
        </div>
      </div>
      <div className="row no-print" style={{ justifyContent: "space-between", gap: 10 }}>
        <div className="tabs" role="group" aria-label={u.repPeriod}>
          {PERIODS.map((d) => <Link key={d} className="tab" aria-current={days === d ? "true" : undefined} href={`/resultados?period=${d}&moeda=${cur}&aba=${tab}`}>{label(d)}</Link>)}
        </div>
        <div className="tabs" role="group" aria-label={u.currencyLabel}>
          {(["BRL", "USD"] as const).map((c) => <Link key={c} className="tab" aria-current={cur === c ? "true" : undefined} href={`/resultados?period=${days}&moeda=${c}&aba=${tab}`}>{c === "BRL" ? "R$ BRL" : "US$ USD"}</Link>)}
        </div>
      </div>

      <div className="tabs no-print" role="group" aria-label={t.resultsTitle}>
        {(["resumo", "relatorio"] as const).map((k) => <Link key={k} className="tab" aria-current={tab === k ? "true" : undefined} href={`/resultados?period=${days}&moeda=${cur}&aba=${k}`}>{k === "resumo" ? u.tabSummary : u.tabReport}</Link>)}
      </div>

      {r.sent === 0 ? (
        <div className="empty">
          <span className="ibox"><BarChart3 aria-hidden="true" /></span>
          <h2>{u.repNoData}</h2>
          <p className="muted" style={{ maxWidth: 420 }}>{t.thenWhat}</p>
          <Link href="/propostas/nova" className="btn btn-primary"><Plus aria-hidden="true" />{t.newProposal}</Link>
        </div>
      ) : (
        <>
          {tab === "resumo" && <>
          <p className="hint">{u.repSample(r.sent)}{!r.enough ? ` · ${u.repTooEarly}` : ""}</p>
          <div className="grid4">
            <Kpi label={u.repWonValue} value={money(r.wonCents)} hint={`${r.accepted} ${u.repAccepted.toLowerCase()}`} />
            <Kpi label={u.repOpenValue} value={money(r.openCents)} hint={`${r.open} ${u.repOpen.toLowerCase()}`} />
            <Kpi label={u.repRate} value={r.rate === null ? "—" : `${Math.round(r.rate * 100)}%`} hint={t.ofSent(r.accepted, r.sent)} />
            <Kpi label={u.repAvgTicket} value={r.avgTicketCents === null ? "—" : money(r.avgTicketCents)} hint={r.accepted ? t.basedOn(r.accepted) : t.noData} />
          </div>
          <div className="grid4">
            <Kpi label={u.repLostValue} value={money(r.lostCents)} hint={`${r.declined} ${u.repDeclined.toLowerCase()} · ${r.expired} ${u.repExpired.toLowerCase()}`} />
            <Kpi label={u.repViewedRate} value={pct(r.viewed, r.sent)} hint={`${r.viewed} / ${r.sent}`} />
            <Kpi label={u.repAvgDays} value={r.avgResponseDays === null ? "—" : t.days(r.avgResponseDays)} hint={r.respondedCount ? t.basedOn(r.respondedCount) : t.noData} />
            <Kpi label={u.repSent} value={String(r.sent)} />
          </div>


          <div className="grid2" style={{ alignItems: "start" }}>
            <section className="card stack" aria-labelledby="fn">
              <h2 id="fn">{u.repFunnel}</h2>
              {[[u.repSent, r.sent], [u.repViewedRate, r.viewed], [u.repAccepted, r.accepted]].map(([k, n]) => (
                <div key={k as string} className="stack" style={{ gap: 4 }}>
                  <div className="row" style={{ justifyContent: "space-between" }}><span>{k}</span><b className="num">{n} · {pct(n as number, r.sent)}</b></div>
                  <div className="bar"><i style={{ width: `${r.sent ? ((n as number) / r.sent) * 100 : 0}%` }} /></div>
                </div>
              ))}
            </section>
            <section className="card stack" aria-labelledby="rs">
              <h2 id="rs">{u.repReasons}</h2>
              {r.reasons.length === 0 ? <p className="muted">{u.repNoReasons}</p> : (
                <ul className="timeline">{r.reasons.map((x) => <li key={x.reason}><span>{x.reason}</span><b className="num">{u.repTimes(x.times)}</b></li>)}</ul>
              )}
            </section>
          </div>
          </>}

          {tab === "relatorio" && hasCharges && (
            <section className="stack" aria-labelledby="ch-sum">
              <h2 id="ch-sum">{u.chargesTitle}</h2>
              <div className="grid3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                <Kpi label={u.chargesReceived} value={money(cs.paidCents)} hint={`${cs.paidCount} ${u.chargeStatus_pago.toLowerCase()}(s)`} />
                <Kpi label={u.chargesOpen} value={money(cs.openCents)} hint={`${cs.openCount} ${u.chargeStatus_aberto.toLowerCase()}(s)`} />
                <Kpi label={u.chargesOverdue} value={money(cs.overdueCents)} hint={`${cs.overdueCount} ${u.chargeStatus_vencido.toLowerCase()}(s)`} />
              </div>
            </section>
          )}

          {tab === "relatorio" && <>
          <section className="stack" aria-labelledby="bm">
            <h2 id="bm">{u.repByMonth}</h2>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th scope="col">{u.colPeriod}</th><th scope="col" className="n">{u.colSent}</th><th scope="col" className="n">{u.colAccepted}</th><th scope="col" className="n">{u.colRate}</th><th scope="col" className="n">{u.colValue}</th><th scope="col" style={{ width: "28%" }}><span className="sr">{u.colValue}</span></th></tr></thead>
                <tbody>
                  {r.byMonth.map((m) => (
                    <tr key={m.month}>
                      <td className="num">{m.month.slice(5)}/{m.month.slice(0, 4)}</td><td className="n">{m.sent}</td><td className="n">{m.accepted}</td><td className="n">{pct(m.accepted, m.sent)}</td><td className="n"><b>{money(m.wonCents)}</b></td>
                      <td><div className="bar" aria-hidden="true"><i style={{ width: `${(m.wonCents / maxMonth) * 100}%` }} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid2" style={{ alignItems: "start" }}>
            <section className="stack" aria-labelledby="bc">
              <h2 id="bc">{u.repByClient}</h2>
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead><tr><th scope="col">{u.colClient}</th><th scope="col" className="n">{u.colSent}</th><th scope="col" className="n">{u.colAccepted}</th><th scope="col" className="n">{u.colValue}</th><th scope="col" className="n">{u.colOpen}</th></tr></thead>
                  <tbody>{r.byClient.map((c) => <tr key={c.client}><td><b>{c.client}</b></td><td className="n">{c.sent}</td><td className="n">{c.accepted}</td><td className="n">{money(c.wonCents)}</td><td className="n">{money(c.openCents)}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section className="stack" aria-labelledby="ti">
              <h2 id="ti">{u.repTopItems}</h2>
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead><tr><th scope="col">{u.colItem}</th><th scope="col" className="n">{t.quantity}</th><th scope="col" className="n">{u.colValue}</th><th scope="col" style={{ width: "26%" }}><span className="sr">{u.colValue}</span></th></tr></thead>
                  <tbody>
                    {r.topItems.length === 0 ? <tr><td colSpan={4} className="muted">{t.noData}</td></tr> : r.topItems.map((i) => (
                      <tr key={i.name}><td><b>{i.name}</b></td><td className="n">{i.times}</td><td className="n">{money(i.cents)}</td><td><div className="bar" aria-hidden="true"><i style={{ width: `${(i.cents / maxItem) * 100}%` }} /></div></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="hint">{u.repItemsAccepted}</p>
            </section>
          </div>
          </>}
        </>
      )}
    </div>
  );
}

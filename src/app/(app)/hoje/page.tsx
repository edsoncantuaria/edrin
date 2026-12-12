import { StatusPill } from "@/components/StatusPill";
import Link from "next/link";
import { BarChart3, CheckCircle2, Circle, Package, Plus, Sparkles, Users } from "lucide-react";
import { AttentionList, type AttentionRow } from "@/components/AttentionList";
import { isTaxId } from "@/lib/br";
import { getDb } from "@/lib/db";
import { followUpMessage } from "@/lib/followup";
import { requireSession, serverBase } from "@/lib/http";
import { dateFmt, tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { formatMoney } from "@/lib/money";
import { defaultCurrency } from "@/lib/types";
import { chargeAlerts, chargeSummary } from "@/lib/service/charges";
import { results, today } from "@/lib/service/insights";
import { getProfile, listClients } from "@/lib/service/library";
import { listNotifications } from "@/lib/service/notifications";
import { getProposal } from "@/lib/service/proposals";

export async function generateMetadata() {
  return { title: tr((await requireSession()).locale).todayTitle };
}

export default async function Today() {
  const s = await requireSession();
  const t = tr(s.locale);
  const u = tu(s.locale);
  const db = getDb();
  const h = today(db, s.workspaceId);
  const r = results(db, s.workspaceId);
  const alerts = chargeAlerts(db, s.workspaceId);
  const defCur = defaultCurrency(s.locale);
  const chSum = chargeSummary(db, s.workspaceId, defCur);
  const recent = listNotifications(db, s.workspaceId, 6);
  const profile = getProfile(db, s.workspaceId);
  const clientsCount = listClients(db, s.workspaceId).length;
  const base = await serverBase();

  const steps = [
    { done: Boolean(profile.legalName.trim() && isTaxId(profile.document)), label: u.onboardIssuer, href: "/conta" },
    { done: clientsCount > 0, label: u.onboardClient, href: "/clientes" },
    { done: h.total > 0, label: u.onboardDraft, href: "/propostas/nova" },
    { done: h.counts.enviada + h.counts.vista + h.counts.aceita + h.counts.recusada + h.counts.expirada > 0, label: u.onboardSend, href: "/propostas" },
  ];
  const doneSteps = steps.filter((x) => x.done).length;
  const showOnboarding = doneSteps < steps.length;

  const rows: AttentionRow[] = h.attention.map((a) => {
    const p = getProposal(db, s.workspaceId, a.proposalId);
    const link = p.latest.token ? `${base}/p/${p.latest.token}` : "";
    return {
      key: `${a.proposalId}:${a.reason}`, proposalId: a.proposalId, title: a.title, client: a.client, phone: p.client?.phone ?? "", reason: a.reason, days: a.days,
      message: followUpMessage({ locale: p.latest.data.lang, client: a.client, title: a.title, totalCents: p.latest.totalCents, expiresAt: p.latest.expiresAt, link }),
    };
  });

  const alertText = (a: (typeof alerts)[number]) =>
    a.kind === "due_tomorrow" ? u.chargeAlertDueTomorrow(a.installmentNo, a.installmentTotal)
    : a.kind === "due_today" ? u.chargeAlertDueToday(a.installmentNo, a.installmentTotal)
    : a.kind === "overdue" ? u.chargeAlertOverdue(a.installmentNo, a.installmentTotal, a.days)
    : a.days === 0 ? u.chargeAlertPaidToday(a.installmentNo, a.installmentTotal)
    : u.chargeAlertPaidYesterday(a.installmentNo, a.installmentTotal);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-head">
        <h1>{t.todayTitle}</h1>
        <Link href="/propostas/nova" className="btn btn-primary"><Plus aria-hidden="true" />{t.newProposal}</Link>
      </div>

      {showOnboarding && (
        <section className="card card-xl stack" aria-labelledby="onb-h" style={{ gap: 14 }}>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <span className="row" style={{ gap: 10 }}>
              <span className="ibox"><Sparkles aria-hidden="true" /></span>
              <h2 id="onb-h" style={{ margin: 0 }}>{h.total === 0 ? t.firstStepsTitle : u.onboardTitle}</h2>
            </span>
            <span className="row" style={{ gap: 10, alignItems: "center" }}>
              <span className="hint num">{u.onboardProgress(doneSteps, steps.length)}</span>
              {h.total === 0 && <Link href="/propostas/nova" className="btn btn-primary btn-sm">{t.createProposal}</Link>}
            </span>
          </div>
          <div className="bar" aria-hidden="true"><i style={{ width: `${(doneSteps / steps.length) * 100}%` }} /></div>
          <ul className="grid2" style={{ listStyle: "none", margin: 0, padding: 0, gap: 10 }}>
            {steps.map((st) => (
              <li key={st.href}>
                <Link
                  href={st.href}
                  className="row"
                  style={{
                    gap: 10, padding: "10px 12px", borderRadius: "var(--r-md)", border: "1px solid var(--border)",
                    textDecoration: "none", color: st.done ? "var(--muted-foreground)" : "inherit",
                    background: st.done ? "var(--muted)" : "var(--card)",
                  }}
                >
                  {st.done ? <CheckCircle2 aria-hidden="true" style={{ color: "var(--success)", flexShrink: 0 }} /> : <Circle aria-hidden="true" style={{ color: "var(--primary-text)", flexShrink: 0 }} />}
                  <span style={{ textDecoration: st.done ? "line-through" : "none", fontSize: 14 }}>{st.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {h.total > 0 && (
        <div className="grid3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
          <div className="card card-xl stack" style={{ gap: 6 }}>
            <span className="lbl muted">{t.waiting}</span>
            {h.waiting.length === 0 ? <span className="big num">{formatMoney(0, s.locale, defCur)}</span> : h.waiting.map((w) => <span key={w.currency} className="big num">{formatMoney(w.cents, s.locale, w.currency)}</span>)}
            <span className="muted">{t.waitingIn(h.waitingCount)}</span>
          </div>

          <div className="card card-xl stack" style={{ gap: 6 }}>
            <span className="lbl muted">{t.last90}</span>
            {r.sent > 0 ? (
              <Link href="/resultados" className="big num" style={{ fontSize: 26, textDecoration: "none", color: "inherit" }}>
                {t.ofSent(r.accepted, r.sent)}
              </Link>
            ) : <span className="muted">{t.thenWhat}</span>}
            {chSum.paidCount + chSum.openCount + chSum.overdueCount > 0 ? (
              <span className="hint num">
                {u.chargesReceived}: {formatMoney(chSum.paidCents, s.locale, defCur)} · {u.chargesOpen}: {formatMoney(chSum.openCents + chSum.overdueCents, s.locale, defCur)}
              </span>
            ) : (
              <Link href="/resultados" className="hint">{t.navResults}</Link>
            )}
          </div>

          <div className="card card-xl stack" style={{ gap: 10 }}>
            <span className="lbl muted">{u.todayByStatus}</span>
            <div className="row" style={{ gap: 8 }}>
              {(["rascunho", "enviada", "vista", "aceita"] as const).map((st) => (
                <Link key={st} href={`/propostas?status=${st}`} className="status-link">
                  <StatusPill status={st} locale={s.locale} count={h.counts[st] ?? 0} />
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid2" style={{ gap: 20, alignItems: "start" }}>
        <div className="stack" style={{ gap: 20 }}>
          {h.total > 0 && (
            <section className="card stack" aria-labelledby="attn-h" style={{ gap: 12 }}>
              <h2 id="attn-h">{t.needsAttention}</h2>
              {rows.length === 0 ? <p className="muted" style={{ margin: 0 }}>{t.nothingToday}</p> : <AttentionList rows={rows} locale={s.locale} />}
            </section>
          )}

          <section className="card stack" aria-labelledby="ch-today-h" style={{ gap: 12 }}>
            <h2 id="ch-today-h">{u.todayCharges}</h2>
            {alerts.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>{u.todayNoCharges}</p>
            ) : (
              <ul className="timeline">
                {alerts.map((a) => (
                  <li key={a.chargeId}>
                    <span>
                      <Link href={`/propostas/${a.proposalId}`} style={{ fontWeight: 700, color: "inherit", textDecoration: "none" }}>
                        #{a.proposalNumber} {a.client}
                      </Link>
                      {" — "}
                      <span style={{ color: a.kind === "overdue" ? "var(--destructive)" : a.kind === "paid_recently" ? "var(--success)" : "inherit" }}>
                        {alertText(a)}
                      </span>
                    </span>
                    <b className="num">{formatMoney(a.amountCents, s.locale, a.currency)}</b>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="stack" style={{ gap: 20 }}>
          <section className="card stack" aria-labelledby="rec-h" style={{ gap: 12 }}>
            <h2 id="rec-h">{u.todayRecent}</h2>
            {recent.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>{u.todayNoRecent}</p>
            ) : (
              <ul className="timeline">
                {recent.map((n) => (
                  <li key={n.id}>
                    <span>
                      {n.proposalId ? (
                        <Link href={`/propostas/${n.proposalId}`} style={{ color: "inherit", textDecoration: "none", fontWeight: n.readAt ? 500 : 700 }}>{n.title}</Link>
                      ) : n.title}
                    </span>
                    <span className="hint num">{dateFmt(s.locale, n.createdAt, true)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card stack" aria-labelledby="short-h" style={{ gap: 12 }}>
            <h2 id="short-h">{u.todayShortcuts}</h2>
            <div className="row" style={{ gap: 8 }}>
              <Link href="/propostas/nova" className="btn btn-sm"><Plus aria-hidden="true" />{t.newProposal}</Link>
              <Link href="/clientes" className="btn btn-sm"><Users aria-hidden="true" />{t.navClients}</Link>
              <Link href="/catalogo" className="btn btn-sm"><Package aria-hidden="true" />{t.navCatalog}</Link>
              <Link href="/resultados" className="btn btn-sm"><BarChart3 aria-hidden="true" />{t.navResults}</Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

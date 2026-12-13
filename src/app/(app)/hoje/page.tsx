import Link from "next/link";
import { CheckCircle2, Circle, Plus, Sparkles } from "lucide-react";
import { Acc } from "@/components/Acc";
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
import { today } from "@/lib/service/insights";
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
  const alerts = chargeAlerts(db, s.workspaceId);
  const defCur = defaultCurrency(s.locale);
  const chSum = chargeSummary(db, s.workspaceId, defCur);
  const recent = listNotifications(db, s.workspaceId, 8);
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

  const urgentCharges = alerts.filter((a) => a.kind !== "paid_recently");
  const pendingDecisionsCount = rows.length + urgentCharges.length;
  const waitingHref = h.counts.enviada > 0 ? "/propostas?status=enviada" : h.counts.vista > 0 ? "/propostas?status=vista" : "/propostas";
  const waitingValue = h.waiting.length === 0
    ? formatMoney(0, s.locale, defCur)
    : h.waiting.map((w) => formatMoney(w.cents, s.locale, w.currency)).join(" · ");

  const alertText = (a: (typeof alerts)[number]) =>
    a.kind === "due_tomorrow" ? u.chargeAlertDueTomorrow(a.installmentNo, a.installmentTotal)
    : a.kind === "due_today" ? u.chargeAlertDueToday(a.installmentNo, a.installmentTotal)
    : a.kind === "overdue" ? u.chargeAlertOverdue(a.installmentNo, a.installmentTotal, a.days)
    : a.days === 0 ? u.chargeAlertPaidToday(a.installmentNo, a.installmentTotal)
    : u.chargeAlertPaidYesterday(a.installmentNo, a.installmentTotal);

  const onboardingStepsList = (
    <>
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
              <span style={{ textDecoration: st.done ? "line-through" : "none" }}>{st.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page-head">
        <h1>{t.todayTitle}</h1>
        <Link href="/propostas/nova" className="btn btn-primary"><Plus aria-hidden="true" />{t.createProposal}</Link>
      </div>

      {h.total === 0 ? (
        <section className="card card-xl stack" aria-labelledby="onb-h" style={{ gap: 14 }}>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <span className="row" style={{ gap: 10 }}>
              <span className="ibox"><Sparkles aria-hidden="true" /></span>
              <h2 id="onb-h" style={{ margin: 0 }}>{t.firstStepsTitle}</h2>
            </span>
            <span className="hint num">{u.onboardProgress(doneSteps, steps.length)}</span>
          </div>
          {onboardingStepsList}
        </section>
      ) : (
        <>
          <nav className="exc-strip" aria-label={u.todayExceptionsAria}>
            <a href="#decisoes" className={`exc-cell${pendingDecisionsCount > 0 ? " is-alert" : ""}`}>
              <span className="exc-cell-lbl">
                {pendingDecisionsCount > 0 && <span className="exc-dot" aria-hidden="true" />}
                {u.todayNeedsDecision}
              </span>
              <span className="exc-cell-val num">{pendingDecisionsCount}</span>
              <span className="exc-cell-sub">{u.todayDecisionsCount(pendingDecisionsCount)}</span>
            </a>

            <Link href={waitingHref} className="exc-cell">
              <span className="exc-cell-lbl">{t.waiting}</span>
              <span className="exc-cell-val num">{waitingValue}</span>
              <span className="exc-cell-sub num">{t.waitingIn(h.waitingCount)}</span>
            </Link>

            <Link href="/propostas?status=vista" className={`exc-cell${h.counts.vista > 0 ? " is-alert" : ""}`}>
              <span className="exc-cell-lbl">
                {h.counts.vista > 0 && <span className="exc-dot" aria-hidden="true" />}
                {u.todayViewedOpen}
              </span>
              <span className="exc-cell-val num">{h.counts.vista ?? 0}</span>
              <span className="exc-cell-sub">{t.status_vista}</span>
            </Link>

            {chSum.overdueCount > 0 ? (
              <a href="#decisoes" className="exc-cell is-alert">
                <span className="exc-cell-lbl">
                  <span className="exc-dot" aria-hidden="true" />
                  {u.todayOverdueCharges}
                </span>
                <span className="exc-cell-val num">{formatMoney(chSum.overdueCents, s.locale, defCur)}</span>
                <span className="exc-cell-sub num">{chSum.overdueCount}</span>
              </a>
            ) : (
              <Link href="/propostas?status=rascunho" className="exc-cell">
                <span className="exc-cell-lbl">{u.todayDrafts}</span>
                <span className="exc-cell-val num">{h.counts.rascunho ?? 0}</span>
                <span className="exc-cell-sub">{t.status_rascunho}</span>
              </Link>
            )}
          </nav>

          <section id="decisoes" className="decision-box" aria-labelledby="dec-h">
            <div className="decision-head">
              <h2 id="dec-h">{u.todayDecisions}</h2>
              <span className="decision-count num">
                {pendingDecisionsCount > 0 && <span className="exc-dot" aria-hidden="true" />}
                {u.todayDecisionsCount(pendingDecisionsCount)}
              </span>
            </div>

            {rows.length === 0 && alerts.length === 0 ? (
              <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                <p className="muted" style={{ margin: 0 }}>{t.nothingToday}</p>
                <Link href="/propostas" className="btn btn-sm">{u.viewProposals}</Link>
              </div>
            ) : (
              <div className="stack" style={{ gap: 14 }}>
                {rows.length > 0 && <AttentionList rows={rows} locale={s.locale} />}
                {alerts.length > 0 && (
                  <div className="stack" style={{ gap: 8 }}>
                    <span className="lbl muted">{u.todayCharges}</span>
                    <ul className="timeline">
                      {alerts.map((a) => (
                        <li key={a.chargeId}>
                          <span>
                            <Link href={`/propostas/${a.proposalId}`} style={{ fontWeight: 600, color: "inherit", textDecoration: "none" }}>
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
                  </div>
                )}
              </div>
            )}
          </section>

          {showOnboarding && (
            <Acc id="primeiros-passos" title={u.onboardTitle} hint={u.onboardProgress(doneSteps, steps.length)} open={false}>
              {onboardingStepsList}
            </Acc>
          )}

          <Acc id="atividade" title={u.todayRecent} hint={recent.length ? String(recent.length) : undefined} open={false}>
            {recent.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>{u.todayNoRecent}</p>
            ) : (
              <ul className="timeline">
                {recent.map((n) => (
                  <li key={n.id}>
                    <span>
                      {n.proposalId ? (
                        <Link href={`/propostas/${n.proposalId}`} style={{ color: "inherit", textDecoration: "none", fontWeight: n.readAt ? 500 : 600 }}>{n.title}</Link>
                      ) : n.title}
                    </span>
                    <span className="hint num">{dateFmt(s.locale, n.createdAt, true)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Acc>
        </>
      )}
    </div>
  );
}

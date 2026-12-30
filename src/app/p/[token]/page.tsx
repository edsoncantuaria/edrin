import { getLocale } from "@/lib/locale";
import { Fragment } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PublicActions } from "@/components/PublicActions";
import { PublicCharges } from "@/components/PublicCharges";
import { Mark } from "@/components/Logo";
import { getDb } from "@/lib/db";
import { clientIp } from "@/lib/http";
import { dateFmt, tr } from "@/lib/i18n";
import { applySelectedOptionals, calculateData, formatMoney, formatQty } from "@/lib/money";
import { tx } from "@/lib/i18n-extra";
import { serverBase } from "@/lib/http";
import { hit } from "@/lib/ratelimit";
import { limits } from "@/lib/ratelimit";
import { hashIp } from "@/lib/crypto";
import { countsAsView } from "@/lib/status";
import { openPublic } from "@/lib/service/proposals";
import { PublicAccessForm } from "@/components/PublicAccessForm";
import { publicAccess } from "@/lib/public-access";
import type { Gate } from "@/lib/service/access";
import { listPublicCharges } from "@/lib/service/charges";
import { listPublicAttachments } from "@/lib/service/attachments";
import { tu } from "@/lib/i18n-ui";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Edrin" }, robots: { index: false, follow: false } };

async function Unavailable() {
  const t = tr(await getLocale());
  return (
    <main id="main" className="center">
      <div className="narrow" style={{ textAlign: "center", justifyItems: "center" }}>
        <Mark size={44} />
        <h1>{t.notFoundTitle}</h1>
        <p className="muted">{t.notFoundBody}</p>
      </div>
    </main>
  );
}

function Locked({ token, gate }: { token: string; gate: Gate }) {
  const L = gate.lang;
  const t = tr(L);
  const u = tu(L);
  const message = gate.closed === "expired" ? t.stExpired : gate.closed === "declined" ? t.stDeclined : gate.closed === "superseded" ? t.stSuperseded : null;
  return (
    <main id="main" className="public" lang={L} style={{ maxWidth: 520 }}>
      <header className="sheet">
        <div>
          <h1>{gate.issuer}</h1>
          {gate.legalName && gate.legalName !== gate.issuer && <p>{gate.legalName}</p>}
          <p className="muted">{u.accessVia}</p>
        </div>
        {!message && gate.expiresAt && <p className="num">{u.accessValid(dateFmt(L, gate.expiresAt))}</p>}
      </header>
      <section className="client-copy">
        {message ? <p role="status">{message}</p> : <PublicAccessForm token={token} locale={L} />}
      </section>
    </main>
  );
}

export default async function PublicProposal({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = getDb();
  const ip = await clientIp();
  if (!hit(`public:${ip}`, limits.publicLink(), 60_000)) notFound();

  const access = await publicAccess(db, token);
  if (!access) return <Unavailable />;
  const { gate, owner, confirmed } = access;

  // Antes da confirmação (e quando o link não aceita mais leitura) só saem emissor e validade.
  if (gate.closed || (!owner && !confirmed)) return <Locked token={token} gate={gate} />;

  const ua = (await headers()).get("user-agent");
  const view = openPublic(db, token, { countView: confirmed && !owner && countsAsView("GET", ua), ipHash: hashIp(ip) });
  if (view.kind === "missing") return <Unavailable />;

  const { version: v } = view;
  const L = v.data.lang;
  const t = tr(L);
  const snap = v.data.snapshot!;
  const displayData = v.status === "aceita" && v.selectedOptionals.length > 0 ? applySelectedOptionals(v.data, v.selectedOptionals) : v.data;
  const calc = calculateData(displayData);
  const money = (c: number) => formatMoney(c, L, v.data.currency ?? "BRL");
  const x = tx(L);
  const u = tu(L);
  const attachments = listPublicAttachments(db, view.proposalId);
  const para = (text: string) => text.split(/\n{2,}/).filter(Boolean).map((q, i) => <p key={i}>{q}</p>);
  const list = (text: string) => <ul className="stack" style={{ margin: 0, paddingLeft: 20 }}>{text.split("\n").map((l) => l.trim()).filter(Boolean).map((l, i) => <li key={i}>{l}</li>)}</ul>;
  const firm = displayData.items.map((it, i) => ({ it, i })).filter((r) => !r.it.optional);
  const optional = displayData.items.map((it, i) => ({ it, i })).filter((r) => r.it.optional);
  const groups: string[] = [];
  for (const r of firm) if (!groups.includes(r.it.group)) groups.push(r.it.group);

  const status =
    view.acceptance ? <div className="banner ok" role="status">{t.stAccepted(view.acceptance.name, dateFmt(L, view.acceptance.at, true))}</div>
    : view.superseded ? <div className="banner info" role="status">{t.stSuperseded}</div>
    : v.status === "recusada" ? <div className="banner no" role="status">{t.stDeclined}</div>
    : v.status === "expirada" ? <div className="banner" role="status">{t.stExpired}</div>
    : null;

  return (
    <main id="main" className="public" lang={L}>
      {owner && !confirmed && <p className="banner info">{u.ownerPreview}</p>}
      <article className="sheet">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="row" style={{ gap: 8 }}>{snap.issuer.logo ? <img src={snap.issuer.logo} alt="" style={{ height: 32, width: "auto", maxWidth: 140, objectFit: "contain" }} /> : <Mark size={24} />}<b>{snap.issuer.name}</b></span>
        <span className="hint">{t.publicProposal(view.proposalNumber)} · {t.version} {v.version}</span>
      </div>

      {status}

      <header className="cover">
        <h1>{v.data.title}</h1>
        <p style={{ opacity: 0.8 }}>{t.publicFor(snap.client.name)}{snap.client.company ? ` · ${snap.client.company}` : ""}</p>
        <div className="facts">
          <div><small>{t.totalLabel}</small><b className="y num">{money(calc.totalCents)}</b></div>
          <div><small>{t.valid}</small><b className="num">{dateFmt(L, v.expiresAt)}</b></div>
        </div>
        {view.canRespond && (
          <div style={{ marginTop: 18 }}>
            <a href="#acc" className="btn btn-primary btn-sm" >{u.jumpToSign}</a>
          </div>
        )}
      </header>

      {(v.data.context.trim() || v.data.objectives.trim()) && (
        <section className="stack"><h2>{x.pdf_context}</h2>{para(v.data.context)}{v.data.objectives.trim() && <><h3>{x.pdf_objectives}</h3>{list(v.data.objectives)}</>}</section>
      )}
      {v.data.approach.trim() && <section className="stack"><h2>{x.pdf_approach}</h2>{para(v.data.approach)}</section>}
      {v.data.scope.trim() && <section className="stack"><h2>{t.scopeTitle}</h2>{para(v.data.scope)}</section>}
      {v.data.deliverables.trim() && <section className="stack"><h2>{x.pdf_deliverables}</h2>{list(v.data.deliverables)}</section>}
      {v.data.outOfScope.trim() && <section className="stack"><h2>{x.pdf_outOfScope}</h2>{list(v.data.outOfScope)}</section>}
      {v.data.assumptions.trim() && <section className="stack"><h2>{x.pdf_assumptions}</h2>{list(v.data.assumptions)}</section>}
      {v.data.phases.length > 0 && (
        <section className="stack" aria-labelledby="phs">
          <h2 id="phs">{x.pdf_phases}</h2>
          <table>
            <thead><tr><th scope="col">{x.pdf_phase}</th><th scope="col">{x.pdf_duration}</th></tr></thead>
            <tbody>{v.data.phases.map((ph, i) => <tr key={i}><td><b>{ph.name}</b>{ph.description && <div className="hint">{ph.description}</div>}</td><td>{ph.duration}</td></tr>)}</tbody>
          </table>
        </section>
      )}

      <section className="stack" aria-labelledby="its">
        <h2 id="its">{x.pdf_investment}</h2>
        <table>
          <thead><tr><th scope="col">{t.pdf_item}</th><th scope="col" className="n">{t.pdf_qty}</th><th scope="col" className="n">{t.pdf_amount}</th></tr></thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g}>
                {g && <tr><th scope="rowgroup" colSpan={3} style={{ textAlign: "left" }}>{g}</th></tr>}
                {firm.filter((r) => r.it.group === g).map((r) => (
                  <tr key={r.i}>
                    <td><b>{r.it.name}</b>{r.it.description && <div className="hint">{r.it.description}</div>}</td>
                    <td className="n">{formatQty(r.it.qtyH)}{r.it.unit ? ` ${r.it.unit}` : ""}</td>
                    <td className="n">{money(calc.lines[r.i].totalCents)}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
        <div className="totals num">
          <div><span>{t.subtotalLabel}</span><span>{money(calc.subtotalCents)}</span></div>
          {calc.discountCents > 0 && <div><span>{t.pdf_discount}</span><span>− {money(calc.discountCents)}</span></div>}
          {calc.taxCents > 0 && <div><span>{v.data.tax.mode === "added" ? t.pdf_tax : t.pdf_taxIncl}</span><span>{money(calc.taxCents)}</span></div>}
          <div className="grand"><span>{t.totalLabel}</span><span>{money(calc.totalCents)}</span></div>
        </div>
      </section>

      {optional.length > 0 && (
        <section className="stack"><h2>{x.pdf_optional}</h2>
          <ul className="timeline">{optional.map((r) => <li key={r.i}><span><b>{r.it.name}</b>{r.it.description && <span className="hint"> · {r.it.description}</span>}</span><span className="num">{money(calc.lines[r.i].totalCents)}</span></li>)}</ul>
        </section>
      )}

      {(v.data.installments > 1 || calc.entryCents > 0 || v.data.paymentNote.trim()) && (
        <section className="stack"><h2>{t.paymentTitle}</h2>
          <ul className="timeline">
            {calc.entryCents > 0 && <li><span>{t.pdf_entry}</span><span className="num">{money(calc.entryCents)}</span></li>}
            {(v.data.installments > 1 || calc.entryCents > 0) && calc.installments.map((c, i) => <li key={i}><span>{i + 1}/{calc.installments.length}</span><span className="num">{money(c)}</span></li>)}
          </ul>
          {v.data.paymentNote.trim() && <><h3>{x.pdf_methods}</h3>{para(v.data.paymentNote)}</>}
        </section>
      )}

      {v.data.clauses.map((cl, i) => <section key={i} className="stack"><h2>{cl.title}</h2>{para(cl.body)}</section>)}
      {v.data.terms.trim() && <section className="stack"><h2>{t.termsTitle}</h2>{para(v.data.terms)}</section>}
      {v.data.nextSteps.trim() && <section className="stack"><h2>{x.pdf_nextSteps}</h2>{list(v.data.nextSteps)}</section>}
      {v.data.showAbout && (snap.issuer.about?.trim() || snap.issuer.phone || snap.issuer.website) && (
        <section className="stack"><h2>{x.pdf_about} {snap.issuer.legalName || snap.issuer.name}</h2>{snap.issuer.about && para(snap.issuer.about)}<p className="hint">{[snap.issuer.phone, snap.issuer.website, snap.issuer.address].filter(Boolean).join(" · ")}</p></section>
      )}

      <section className="stack" aria-labelledby="sg">
        <h2 id="sg">{x.pdf_esign}</h2>
        <p className="hint">{x.pdf_esignText}</p>
        <ul className="timeline">
          {(["issuer", "client"] as const).map((role) => {
            const g = view.signatures.find((y) => y.role === role);
            return (
              <li key={role}>
                <span><b>{role === "issuer" ? x.pdf_contractor : x.pdf_contracting}:</b> {g ? `${g.name} · ${g.documentMasked}` : role === "issuer" ? (snap.issuer.legalName || snap.issuer.name) : snap.client.name}</span>
                <span className="hint num">{g ? dateFmt(L, g.signedAt, true) : x.pdf_pending}</span>
              </li>
            );
          })}
        </ul>
        {view.signatures.length > 0 && <p className="hint"><a href={`/verificar/${(view.signatures.find((y) => y.role === "client") ?? view.signatures[0]).code}`}>{x.pdf_verify} /verificar</a></p>}
      </section>

      </article>

      <div className="client-copy">
      {v.status === "aceita" && <PublicCharges token={token} charges={listPublicCharges(db, v.id)} locale={L} />}

      {attachments.length > 0 && (
        <section className="card stack" aria-labelledby="pub-att">
          <h2 id="pub-att">{u.attachmentsTitle}</h2>
          <ul className="timeline">
            {attachments.map((a) => (
              <li key={a.id}>
                <span><b>{a.filename}</b></span>
                <a className="btn btn-sm" href={`/api/p/${token}/attachments/${a.id}`}>{t.downloadPdf}</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {view.comments.length > 0 && (
        <section className="card stack" aria-labelledby="pub-cm">
          <h2 id="pub-cm">{t.comments}</h2>
          <ul className="timeline">
            {view.comments.map((c, i) => (
              <li key={i}><span><b>{c.author}</b>: {c.body}</span><span className="hint num">{dateFmt(L, c.at, true)}</span></li>
            ))}
          </ul>
        </section>
      )}

      <PublicActions
        token={token} locale={L} canRespond={view.canRespond && confirmed}
        doc={{ legacy: v.legacyRender, data: displayData, number: view.proposalNumber, version: v.version, clientName: snap.client.name, clientCompany: snap.client.company, issuerName: snap.issuer.name, issuerEmail: snap.issuer.email, expiresAt: v.expiresAt, link: null, signatures: view.signatures, verifyBase: await serverBase() }}
      />
      {v.docHash && <p className="hint" style={{ overflowWrap: "anywhere" }}>{t.pdf_doc}: {v.docHash}</p>}
      </div>
    </main>
  );
}

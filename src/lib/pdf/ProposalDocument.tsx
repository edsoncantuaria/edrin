import type React from "react";
import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { calculateData, formatMoney, formatQty } from "@/lib/money";
import { dateFmt, tr } from "@/lib/i18n";
import { tx } from "@/lib/i18n-extra";
import { formatTaxId } from "@/lib/br";
import type { SignatureView } from "@/lib/service/signatures";
import type { StoredData } from "@/lib/types";
import { palettes } from "./tokens";

export type DocProps = {
  legacy?: boolean;
  data: StoredData;
  number: number;
  version: number;
  clientName: string;
  clientCompany?: string;
  issuerName: string;
  issuerEmail?: string;
  expiresAt?: string | null;
  link?: string | null;
  /** Assinaturas já registradas (emissor e cliente). */
  signatures?: SignatureView[];
  /** Endereço público do app, para o link de verificação impresso no PDF. */
  verifyBase?: string;
  /** Dados do emissor e do cliente na prévia de rascunho (depois de enviada vêm do snapshot). */
  logo?: string;
  issuerProfile?: { legalName: string; document: string; phone: string; website: string; address: string; about: string; paymentInfo?: string };
  clientDocument?: string;
  /** Prévia de rascunho: sem data de validade real. */
  draft?: boolean;
  /** Demonstração pública: sem link nem assinatura; o PDF avisa que não é contrato assinado. */
  demo?: boolean;
};

const DAYS_WORD = { en: "days", "pt-BR": "dias", es: "días" } as const;

let registered = false;
/** Registra Hanken Grotesk (TTF/WOFF estático; o react-pdf não lê variável nem WOFF2). */
export function registerFonts(base: string): void {
  if (registered) return;
  registered = true;
  Font.register({
    family: "Hanken Grotesk",
    fonts: [400, 600, 700, 800].map((w) => ({ src: `${base}/hanken-grotesk-latin-${w}-normal.woff`, fontWeight: w as 400 | 600 | 700 | 800 })),
  });
  Font.registerHyphenationCallback((w) => [w]); // não quebra palavra no meio
}

export function ProposalDocument(p: DocProps) {
  const L = p.data.lang;
  const t = tr(L);
  // Versões enviadas antes desta identidade mantêm as cores com que foram assinadas.
  const c = palettes[p.legacy ? (`legado-${p.data.palette}` as const) : p.data.palette];
  const calc = calculateData(p.data);
  const money = (v: number) => formatMoney(v, L, p.data.currency ?? "BRL");
  const validity = p.draft || !p.expiresAt ? `${p.data.validityDays} ${DAYS_WORD[L]}` : dateFmt(L, p.expiresAt);

  const s = StyleSheet.create({
    page: { backgroundColor: c.page, color: c.ink, fontFamily: "Hanken Grotesk", fontSize: 10, paddingTop: 54, paddingBottom: 64, paddingHorizontal: 54 },
    cover: { backgroundColor: c.cover, color: c.coverInk, fontFamily: "Hanken Grotesk", padding: 54, justifyContent: "space-between" },
    brandRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    brand: { fontSize: 11, fontWeight: 600 },
    badge: { width: 22, height: 22, borderRadius: 6, backgroundColor: c.accent },
    kind: { fontSize: 10, opacity: 0.7 },
    revision: { width: 40, height: 3, backgroundColor: c.accent, marginBottom: 14 },
    title: { fontSize: 28, fontWeight: 600, lineHeight: 1.05, letterSpacing: -1 },
    forLine: { fontSize: 15, marginTop: 14, opacity: 0.8 },
    facts: { flexDirection: "row", borderTopWidth: 1, borderTopColor: p.legacy && p.data.palette === "tinta" ? "#3A342A" : c.line, paddingTop: 16 },
    fact: { flexGrow: 1, flexBasis: 0 },
    factLabel: { fontSize: 9, opacity: 0.65, marginBottom: 2 },
    factValue: { fontSize: 16, fontWeight: 600 },
    factAccent: { fontSize: 16, fontWeight: 600, color: p.data.palette === "tinta" ? c.accent : c.ink },
    h2: { fontSize: 15, fontWeight: 600, letterSpacing: -0.3, marginTop: 22, marginBottom: 8 },
    body: { fontSize: 10.5, lineHeight: 1.45 },
    thead: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: c.ink, paddingBottom: 5, fontSize: 9, fontWeight: 600, color: c.muted },
    row: { flexDirection: "row", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: c.line },
    colName: { flexGrow: 1, flexBasis: 0, paddingRight: 8 },
    colQty: { width: 44, textAlign: "right" },
    colUnit: { width: 76, textAlign: "right" },
    colAmt: { width: 82, textAlign: "right" },
    desc: { fontSize: 9, color: c.muted, marginTop: 1, lineHeight: 1.35 },
    totals: { marginTop: 12, alignSelf: "flex-end", width: 230 },
    tline: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
    tbig: { flexDirection: "row", justifyContent: "space-between", marginTop: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.ink, fontSize: 14, fontWeight: 600 },
    foot: { position: "absolute", left: 54, right: 54, bottom: 30, flexDirection: "row", justifyContent: "space-between", fontSize: 8.5, color: c.muted, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8 },
    box: { borderWidth: 1, borderColor: c.line, borderRadius: 8, padding: 12, marginTop: 6 },
    mono: { fontSize: 8, color: c.muted },
  });

  const footer = (
    <View fixed style={s.foot}>
      <Text>{p.issuerName}{p.issuerEmail ? ` · ${p.issuerEmail}` : ""}</Text>
      <Text>{`${t.pdf_number} ${p.number} · ${t.pdf_version} ${p.version}`}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );

  const paragraphs = (text: string) => text.split(/\n{2,}/).filter(Boolean).map((para, i) => <Text key={i} style={[s.body, { marginBottom: 6 }]}>{para}</Text>);

  const x = tx(L);
  const issuerPay = (p.issuerProfile as { paymentInfo?: string } | undefined)?.paymentInfo ?? "";
  const snapI = p.data.snapshot?.issuer;
  const logoSrc = snapI?.logo || p.logo || "";
  const prof = p.issuerProfile;
  const issuerLegal = snapI?.legalName || prof?.legalName || p.issuerName;
  const issuerDoc = snapI?.document || prof?.document || "";
  const issuerAbout = snapI?.about ?? prof?.about ?? "";
  const issuerContact = [snapI?.phone ?? prof?.phone, snapI?.website ?? prof?.website, snapI?.address ?? prof?.address].filter(Boolean) as string[];
  const clientDoc = p.data.snapshot?.client.document || p.clientDocument || "";
  const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
  const bullets = (text: string) => lines(text).map((l, i) => (
    <View key={i} style={{ flexDirection: "row", marginBottom: 3 }} wrap={false}>
      <Text style={[s.body, { width: 12 }]}>•</Text>
      <Text style={[s.body, { flex: 1 }]}>{l}</Text>
    </View>
  ));
  const section = (key: string, title: string, content: React.ReactNode) => (
    <View key={key} style={{ marginBottom: 4 }}>
      <Text style={s.h2} minPresenceAhead={70}>{title}</Text>
      {content}
    </View>
  );

  const itemRow = (it: (typeof p.data.items)[number], i: number) => (
    <View key={i} style={s.row} wrap={false}>
      <View style={s.colName}>
        <Text style={{ fontWeight: 600 }}>{it.name}</Text>
        {it.description ? <Text style={s.desc}>{it.description}</Text> : null}
      </View>
      <Text style={s.colQty}>{formatQty(it.qtyH)}{it.unit ? ` ${it.unit}` : ""}</Text>
      <Text style={s.colUnit}>{money(it.priceCents)}</Text>
      <Text style={s.colAmt}>{money(calc.lines[i].totalCents)}</Text>
    </View>
  );
  const firm = p.data.items.map((it, i) => ({ it, i })).filter((r) => !r.it.optional);
  const optional = p.data.items.map((it, i) => ({ it, i })).filter((r) => r.it.optional);
  const groups: string[] = [];
  for (const r of firm) if (!groups.includes(r.it.group)) groups.push(r.it.group);
  const pct = (bp: number) => (bp / 100).toString().replace(".", L === "en" ? "." : ",");

  const sigFor = (role: "issuer" | "client") => p.signatures?.find((g) => g.role === role);
  const sigBlock = (role: "issuer" | "client") => {
    const g = sigFor(role);
    const title = role === "issuer" ? x.pdf_contractor : x.pdf_contracting;
    const name = g?.name ?? (role === "issuer" ? issuerLegal : p.clientName);
    const doc = g ? formatTaxId(g.document) : role === "issuer" ? formatTaxId(issuerDoc) : clientDoc ? formatTaxId(clientDoc) : "";
    return (
      <View key={role} style={[s.box, { flexGrow: 1, flexBasis: 0 }]} wrap={false}>
        <Text style={[s.mono, { marginBottom: 3 }]}>{title}</Text>
        <Text style={{ fontWeight: 600 }}>{name}</Text>
        {doc ? <Text style={s.mono}>{doc}</Text> : null}
        {g ? (
          <View style={{ marginTop: 6 }}>
            <Text style={s.mono}>{x.pdf_signedAt} {dateFmt(L, g.signedAt, true)}</Text>
            <Text style={s.mono}>{g.email} · {g.method === "codigo_por_email" ? x.pdf_method_client : g.method === "conta_senha_e_autenticador" ? x.pdf_method_issuer_otp : x.pdf_method_issuer}</Text>
            <Text style={s.mono}>{x.pdf_ip} {g.ip}</Text>
            <Text style={s.mono}>{x.pdf_code}: {g.code}</Text>
          </View>
        ) : (
          <Text style={[s.mono, { marginTop: 6 }]}>{x.pdf_pending}</Text>
        )}
      </View>
    );
  };
  const anySig = p.signatures?.[0];

  const blocks = [
    (p.data.context.trim() || p.data.objectives.trim()) ? section("ctx", x.pdf_context, <View>{paragraphs(p.data.context)}{p.data.objectives.trim() ? <View style={{ marginTop: 4 }}><Text style={[s.body, { fontWeight: 600, marginBottom: 3 }]}>{x.pdf_objectives}</Text>{bullets(p.data.objectives)}</View> : null}</View>) : null,
    p.data.approach.trim() ? section("app", x.pdf_approach, <View>{paragraphs(p.data.approach)}</View>) : null,
    p.data.scope.trim() ? section("scope", t.pdf_scope, <View>{paragraphs(p.data.scope)}</View>) : null,
    p.data.deliverables.trim() ? section("del", x.pdf_deliverables, <View>{bullets(p.data.deliverables)}</View>) : null,
    p.data.outOfScope.trim() ? section("oos", x.pdf_outOfScope, <View>{bullets(p.data.outOfScope)}</View>) : null,
    p.data.assumptions.trim() ? section("asm", x.pdf_assumptions, <View>{bullets(p.data.assumptions)}</View>) : null,
    p.data.phases.length > 0 ? section("ph", x.pdf_phases, (
      <View>
        <View style={s.thead}><Text style={{ width: 120 }}>{x.pdf_phase}</Text><Text style={{ width: 80 }}>{x.pdf_duration}</Text><Text style={{ flex: 1 }}> </Text></View>
        {p.data.phases.map((ph, i) => (
          <View key={i} style={s.row} wrap={false}>
            <Text style={{ width: 120, fontWeight: 600, paddingRight: 8 }}>{ph.name}</Text>
            <Text style={{ width: 80, paddingRight: 8 }}>{ph.duration}</Text>
            <Text style={{ flex: 1, color: c.muted }}>{ph.description}</Text>
          </View>
        ))}
      </View>
    )) : null,
    firm.length > 0 ? section("inv", x.pdf_investment, (
      <View>
        <View style={s.thead} fixed>
          <Text style={s.colName}>{t.pdf_item}</Text><Text style={s.colQty}>{t.pdf_qty}</Text><Text style={s.colUnit}>{t.pdf_unit}</Text><Text style={s.colAmt}>{t.pdf_amount}</Text>
        </View>
        {groups.map((g) => (
          <View key={g}>
            {g ? <Text style={[s.body, { fontWeight: 600, marginTop: 8, marginBottom: 2 }]} minPresenceAhead={50}>{g}</Text> : null}
            {firm.filter((r) => r.it.group === g).map((r) => itemRow(r.it, r.i))}
          </View>
        ))}
        <View style={s.totals} wrap={false}>
          <View style={s.tline}><Text>{t.pdf_subtotal}</Text><Text>{money(calc.subtotalCents)}</Text></View>
          {calc.discountCents > 0 ? (
            <View style={s.tline}><Text>{t.pdf_discount}{p.data.discount.type === "pct" ? ` (${pct(p.data.discount.bp)}%)` : ""}</Text><Text>− {money(calc.discountCents)}</Text></View>
          ) : null}
          {calc.taxCents > 0 ? (
            <View style={s.tline}><Text>{p.data.tax.mode === "added" ? t.pdf_tax : t.pdf_taxIncl} ({pct(p.data.tax.bp)}%)</Text><Text>{p.data.tax.mode === "added" ? "+ " : ""}{money(calc.taxCents)}</Text></View>
          ) : null}
          <View style={s.tbig}><Text>{t.pdf_totalLine}</Text><Text>{money(calc.totalCents)}</Text></View>
        </View>
      </View>
    )) : null,
    optional.length > 0 ? section("opt", x.pdf_optional, <View>{optional.map((r) => itemRow(r.it, r.i))}</View>) : null,
    (p.data.installments > 1 || calc.entryCents > 0 || p.data.paymentNote.trim() || issuerPay) ? section("pay", t.pdf_payment, (
      <View>
        {calc.entryCents > 0 ? <View style={s.tline}><Text>{t.pdf_entry}</Text><Text>{money(calc.entryCents)}</Text></View> : null}
        {p.data.installments > 1 || calc.entryCents > 0 ? calc.installments.map((v, i) => (
          <View key={i} style={s.tline}><Text>{i + 1}/{calc.installments.length}</Text><Text>{money(v)}</Text></View>
        )) : null}
        {(p.data.paymentNote.trim() || issuerPay) ? <View style={{ marginTop: 6 }}><Text style={[s.body, { fontWeight: 600, marginBottom: 2 }]}>{x.pdf_methods}</Text>{paragraphs(p.data.paymentNote.trim() || issuerPay)}</View> : null}
      </View>
    )) : null,
    ...p.data.clauses.map((cl, i) => section(`cl${i}`, cl.title, <View>{paragraphs(cl.body)}</View>)),
    p.data.terms.trim() ? section("terms", t.pdf_terms, <View>{paragraphs(p.data.terms)}</View>) : null,
    p.data.nextSteps.trim() ? section("next", x.pdf_nextSteps, <View>{bullets(p.data.nextSteps)}</View>) : null,
    p.data.showAbout && (issuerAbout.trim() || issuerContact.length > 0) ? section("about", `${x.pdf_about} ${issuerLegal}`, <View>{paragraphs(issuerAbout)}{issuerContact.length > 0 ? <Text style={s.desc}>{issuerContact.join(" · ")}</Text> : null}</View>) : null,
    p.demo ? section("demo", x.pdf_demo, <Text style={[s.body, { fontSize: 9 }]}>{x.pdf_demoText}</Text>) : section("esign", x.pdf_esign, <Text style={[s.body, { fontSize: 9 }]}>{x.pdf_esignText}</Text>),
    p.demo ? null : <View key="sigs" wrap={false}>
      <Text style={s.h2}>{x.pdf_signatures}</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>{sigBlock("issuer")}{sigBlock("client")}</View>
      {anySig ? (
        <View style={{ marginTop: 8 }}>
          <Text style={s.mono}>{x.pdf_hash}: {anySig.docHash}</Text>
          {p.verifyBase ? <Text style={s.mono}>{x.pdf_verify} {p.verifyBase}/verificar/{(p.signatures!.find((g) => g.role === "client") ?? anySig).code}</Text> : null}
        </View>
      ) : p.link ? <Text style={[s.mono, { marginTop: 6 }]}>{t.pdf_acceptHow} {p.link}</Text> : null}
    </View>,
  ].filter(Boolean) as React.ReactNode[];

  return (
    <Document title={`${p.data.title} · ${p.issuerName}`} author={p.issuerName} language={L} subject={t.pdf_proposal}>
      <Page size="A4" style={s.cover}>
        <View style={s.brandRow}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {logoSrc ? <View style={{ backgroundColor: "#FFFFFF", borderRadius: 6, padding: 4 }}><Image src={logoSrc} style={{ height: 30, maxWidth: 120, objectFit: "contain" }} /></View> : <View style={s.badge} />}
            <Text style={s.brand}>{p.issuerName}</Text>
          </View>
          <Text style={s.kind}>{t.pdf_proposal} · {p.number}</Text>
        </View>
        <View>
          <View style={s.revision} />
          <Text style={s.title}>{p.data.title}</Text>
          <Text style={s.forLine}>{t.pdf_for} {p.clientName}{p.clientCompany ? ` · ${p.clientCompany}` : ""}</Text>
          <Text style={[s.forLine, { fontSize: 10, marginTop: 6 }]}>{issuerLegal}{issuerDoc ? ` · ${formatTaxId(issuerDoc)}` : ""}</Text>
        </View>
        <View style={s.facts}>
          <View style={s.fact}><Text style={s.factLabel}>{t.pdf_total}</Text><Text style={s.factAccent}>{money(calc.totalCents)}</Text></View>
          <View style={s.fact}><Text style={s.factLabel}>{t.pdf_valid}</Text><Text style={s.factValue}>{validity}</Text></View>
          <View style={s.fact}><Text style={s.factLabel}>{t.pdf_number}</Text><Text style={s.factValue}>{p.number} · {t.pdf_version} {p.version}</Text></View>
        </View>
      </Page>

      <Page size="A4" style={s.page} wrap>
        {footer}
        {blocks}
      </Page>
    </Document>
  );
}

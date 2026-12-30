"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Download, Mail, MessageCircle, MoreHorizontal, PanelRightClose, PanelRightOpen, Plus, Send, Trash2 } from "@/components/Icon";
import { Checkbox, IntInput, MoneyInput, PctInput, QtyInput, Select, Tooltip } from "./Inputs";
import { buildPdf, PdfPreview } from "./PdfPreview";
import { CatalogDialog, ClientDialog } from "./QuickCreate";
import { Acc } from "./Acc";
import { Flag } from "./Flag";
import { StatusPill } from "./StatusPill";
import { api, ApiError } from "@/lib/client";
import { followUpMessage } from "@/lib/followup";
import { dateFmt, tr, apiMessage } from "@/lib/i18n";
import { clausePresets, tx } from "@/lib/i18n-extra";
import { tu } from "@/lib/i18n-ui";
import { proposalProblems } from "@/lib/validate";
import type { SignatureView } from "@/lib/service/signatures";
import type { ExternalSignature } from "@/lib/service/external";
import type { ChargeView } from "@/lib/service/charges";
import type { AttachmentView } from "@/lib/service/attachments";
import { whatsappUrl } from "@/lib/whatsapp";
import { ExternalSign } from "./ExternalSign";
import { ChargesPanel } from "./ChargesPanel";
import { AttachmentsPanel } from "./AttachmentsPanel";
import { ConfirmDialog } from "./ConfirmDialog";
import type { Profile } from "@/lib/service/library";
import { calculateData, formatMoney } from "@/lib/money";
import type { DocProps } from "@/lib/pdf/ProposalDocument";
import type { ProposalView, EventView } from "@/lib/service/proposals";
import type { VersionDiff } from "@/lib/diff";
import type { CatalogRow } from "@/lib/service/library";
import { defaultCurrency, type Locale, type ProposalData } from "@/lib/types";

type Props = {
  proposal: ProposalView;
  events: EventView[];
  comments: { version: number; author: string; body: string; at: string }[];
  clients: { id: string; name: string; company: string; email: string; document: string }[];
  catalog: CatalogRow[];
  locale: Locale;
  issuer: { name: string; email: string };
  profile: Profile;
  base: string;
  signatures: SignatureView[];
  /** Modo modelo: edita um modelo salvo (sem cliente, envio, histórico). */
  template?: { id: string; name: string };
  /** O autenticador (TOTP) está ativo: enviar e prorrogar pedem o código. */
  totp?: boolean;
  external?: ExternalSignature | null;
  charges?: ChargeView[];
  attachments?: AttachmentView[];
  providerReady?: boolean;
  versionDiff?: { fromVersion: number; toVersion: number; diff: VersionDiff } | null;
};

const strip = (d: ProposalView["latest"]["data"]): ProposalData => { const { snapshot: _s, ...rest } = d; void _s; return rest; };

/** Seção do editor onde mora cada campo com problema: o checklist vira o navegador das seções. */
function sectionOf(field: string): string {
  if (field.startsWith("items")) return "s-it";
  if (field.startsWith("phases")) return "s-ph";
  if (field.startsWith("clauses")) return "s-cls";
  return "s-cl";
}

export function ProposalEditor({ proposal, events, comments, clients, catalog, locale, issuer, profile, base, signatures, template, totp = false, external = null, charges = [], attachments = [], providerReady = false, versionDiff = null }: Props) {
  const t = tr(locale);
  const x = tx(locale);
  const acceptance = signatures.find((g) => g.role === "client");
  const router = useRouter();
  const v = proposal.latest;
  const draft = v.status === "rascunho";
  const [data, setData] = useState<ProposalData>(() => strip(v.data));
  const [clientId, setClientId] = useState(proposal.client?.id ?? "");
  const [save, setSave] = useState<"saved" | "saving" | "error">("saved");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [copied, setCopied] = useState(false);
  const [tplName, setTplName] = useState("");
  const [replyText, setReplyText] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  const [catalogPick, setCatalogPick] = useState("");
  const [clientList, setClientList] = useState(clients);
  const [dialog, setDialog] = useState<"client" | "editClient" | "item" | null>(null);
  const [catalogList, setCatalogList] = useState(catalog);
  const [tab, setTab] = useState<"content" | "document" | "history">("content");
  const [signing, setSigning] = useState<null | "send" | "extend">(null);
  const [pw, setPw] = useState("");
  const [otp, setOtp] = useState("");
  const [showProblems, setShowProblems] = useState(false);
  // Uma seção aberta por vez: a da etapa atual (primeiro erro) ou Cliente.
  const [openId, setOpenId] = useState<string>(() => {
    if (template) return "s-cl";
    if (v.status !== "rascunho") return v.token ? "s-link" : "s-ver";
    const ps = proposalProblems(strip(v.data), { clientId: proposal.client?.id ?? "", clientEmail: clients.find((c) => c.id === proposal.client?.id)?.email ?? "", profile, locale });
    const firstErr = ps.find((q) => q.level === "error" && q.field !== "profile");
    return firstErr ? sectionOf(firstErr.field) : "s-cl";
  });
  const [envioMenu, setEnvioMenu] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem("edrin_inspector_open");
        if (saved === "0") setInspectorOpen(false);
      } catch {}
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const toggleInspector = () => {
    setInspectorOpen((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("edrin_inspector_open", next ? "1" : "0"); } catch {}
      return next;
    });
  };
  const problemsRef = useRef<HTMLElement>(null);
  const [tplTitle, setTplTitle] = useState(template?.name ?? "");
  const first = useRef(true);
  const link = v.token ? `${base}/p/${v.token}` : "";

  // trocar o idioma leva a moeda padrão dele, mas só se a pessoa não tinha escolhido outra
  const setLang = useCallback((lang: Locale) => setData((d) => ({ ...d, lang, currency: d.currency === defaultCurrency(d.lang) ? defaultCurrency(lang) : d.currency })), []);
  const set = useCallback(<K extends keyof ProposalData>(k: K, val: ProposalData[K]) => setData((d) => ({ ...d, [k]: val })), []);
  const setItem = (i: number, patch: Partial<ProposalData["items"][number]>) => setData((d) => ({ ...d, items: d.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));

  // autosave do rascunho
  useEffect(() => {
    if (!draft) return;
    if (first.current) { first.current = false; return; }
    setSave("saving");
    const id = setTimeout(async () => {
      try {
        if (template) await api(`/api/templates/${template.id}`, "PUT", { name: tplTitle.trim() || template.name, data });
        else await api(`/api/proposals/${proposal.id}`, "PUT", { data, clientId: clientId || null });
        setSave("saved");
      }
      catch { setSave("error"); }
    }, 700);
    return () => clearTimeout(id);
  }, [data, clientId, draft, proposal.id, template, tplTitle]);

  useEffect(() => {
    if (!envioMenu) return;
    const close = () => setEnvioMenu(false);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setEnvioMenu(false); };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("click", close); window.removeEventListener("keydown", onKey); };
  }, [envioMenu]);

  const calc = useMemo(() => calculateData(data), [data]);
  const client = clientList.find((c) => c.id === clientId);
  const problems = useMemo(() => (template ? [] : proposalProblems(data, { clientId, clientEmail: clientList.find((c) => c.id === clientId)?.email ?? "", profile, locale })), [data, clientId, clientList, profile, locale, template]);
  const errors = problems.filter((p) => p.level === "error");
  const bad = (field: string) => showProblems && problems.some((p) => p.field === field && p.level === "error");
  const money = (c: number) => formatMoney(c, data.lang, data.currency);

  const doc: DocProps = {
    legacy: v.legacyRender,
    data: draft ? data : v.data, number: proposal.number, version: v.version,
    clientName: v.data.snapshot?.client.name ?? client?.name ?? "—", clientCompany: v.data.snapshot?.client.company ?? client?.company,
    issuerName: v.data.snapshot?.issuer.name ?? issuer.name, issuerEmail: v.data.snapshot?.issuer.email ?? issuer.email,
    expiresAt: v.expiresAt, link: link || null, signatures, verifyBase: base, draft,
    logo: profile.logo, issuerProfile: profile, clientDocument: v.data.snapshot?.client.document ?? client?.document,
  };

  async function act(fn: () => Promise<unknown>, after?: () => void) {
    setBusy(true); setMsg("");
    try { await fn(); after?.(); router.refresh(); }
    catch (e) { setMsg(apiMessage(locale, e)); }
    finally { setBusy(false); }
  }

  function handleAccToggle(id: string, open: boolean) {
    setOpenId((prev) => (open ? id : prev === id ? "" : prev));
  }
  function openSection(id: string) { setTab("content");
    setEnvioMenu(false);
    setOpenId(id);
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "smooth" }), 0);
  }
  function focusField(field: string) { setTab("content");
    setOpenId(sectionOf(field));
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-field="${field}"]`) ?? document.getElementById(sectionOf(field));
      if (!el) return;
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.focus({ preventScroll: true });
    }, 0);
  }
  function askSend() {
    setMsg("");
    if (errors.length > 0) {
      setShowProblems(true);
      setTimeout(() => problemsRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }), 0);
      return;
    }
    setShowProblems(false); setSigning("send");
  }
  async function confirmSign() {
    const password = pw;
    await act(async () => {
      if (signing === "send") { await api(`/api/proposals/${proposal.id}`, "PUT", { data, clientId }); await api(`/api/proposals/${proposal.id}/send`, "POST", { password, otp: otp || undefined }); }
      else await api(`/api/proposals/${proposal.id}/extend`, "POST", { password, otp: otp || undefined });
    }, () => { setSigning(null); setPw(""); setOtp(""); });
  }

  async function download() {
    const b = blob ?? (await buildPdf(doc));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = `${(data.title || "proposta").replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}-v${v.version}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  async function copyLink() {
    await navigator.clipboard?.writeText(link).catch(() => {});
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  const follow = useMemo(() => followUpMessage({ locale: data.lang, client: v.data.snapshot?.client.name ?? client?.name ?? "", title: data.title, totalCents: v.totalCents, currency: data.currency, expiresAt: v.expiresAt, link }), [data.lang, data.currency, data.title, v, client, link]);

  const disc = data.discount;
  const entry = data.entry;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div className="stack" style={{ gap: 4 }}>
          <Link href={template ? "/modelos" : "/propostas"} className="hint">← {template ? tu(locale).templateBack : t.proposalsTitle}</Link>
          <h1 style={{ overflowWrap: "anywhere" }}>{data.title || t.editorTitle}</h1>
          <span className="row" style={{ gap: 8 }}>
            {!template && <StatusPill status={v.status} locale={locale} />}
            {!template && <b className="num" style={{ fontSize: 15 }}>{formatMoney(calc.totalCents, locale, data.currency)}</b>}
            {!template && proposal.viewCount > 0 && (
              <span className="hint num">
                {tu(locale).openedCount(proposal.viewCount)}{proposal.lastViewedAt ? ` · ${dateFmt(locale, proposal.lastViewedAt, true)}` : ""}
              </span>
            )}
            {template ? <span className="hint">{tu(locale).templateEdit}</span> : <span className="hint">#{proposal.number} · {t.version} {v.version}{v.expiresAt ? ` · ${t.validUntil} ${dateFmt(locale, v.expiresAt)}` : ""}</span>}
            {draft && <span className="hint" aria-live="polite" data-testid="save-state">{save === "saving" ? t.saving : save === "error" ? t.saveError : t.saved}</span>}
          </span>
        </div>
        <div className="row">
          {!draft && !template && (
            <div className="menu-wrap">
              <button
                type="button"
                className="btn"
                aria-label={tu(locale).rowActions}
                aria-haspopup="menu"
                aria-expanded={envioMenu}
                onClick={(e) => { e.stopPropagation(); setEnvioMenu((v2) => !v2); }}
                style={{ padding: "0 10px" }}
              >
                <MoreHorizontal aria-hidden="true" />
              </button>
              {envioMenu && (
                <div className="menu-pop" role="menu">
                  {link && <button type="button" className="menu-item" role="menuitem" onClick={() => openSection("s-link")}>{t.link}</button>}
                  {(v.status === "vista" || v.status === "enviada") && <button type="button" className="menu-item" role="menuitem" onClick={() => openSection("s-fu")}>{t.followUp}</button>}
                  <button type="button" className="menu-item" role="menuitem" onClick={() => openSection("s-ver")}>{t.versions}</button>
                </div>
              )}
            </div>
          )}
          <Tooltip label={inspectorOpen ? tu(locale).inspectorCollapse : tu(locale).inspectorOpen} align="right">
            <button type="button" className="btn btn-sm inspector-btn" onClick={toggleInspector} aria-pressed={inspectorOpen} aria-label={inspectorOpen ? tu(locale).inspectorCollapse : tu(locale).inspectorOpen}>
              {inspectorOpen ? <PanelRightClose size={16} aria-hidden="true" /> : <PanelRightOpen size={16} aria-hidden="true" />}
              <span className="inspector-btn-txt">{tu(locale).inspector}</span>
            </button>
          </Tooltip>
          <button className={draft && !template ? "btn" : "btn btn-primary"} onClick={download}><Download aria-hidden="true" />{t.downloadPdf}</button>
          {draft && !template && <button className="btn btn-primary" onClick={askSend} disabled={busy || save === "saving"}><Send aria-hidden="true" />{t.send}</button>}
        </div>
      </div>
      <div aria-live="polite">{msg && <p className="err" role="alert">{msg}</p>}</div>

      {draft && !template && showProblems && (
        <section className={`problems${errors.length === 0 ? " warn" : ""}`} ref={problemsRef} aria-labelledby="prb" tabIndex={-1}>
          <h2 id="prb" style={{ fontSize: 15 }}>{errors.length > 0 ? tu(locale).probTitle(errors.length) : tu(locale).probOk}</h2>
          {problems.length > 0 && <ul>
            {problems.map((p, i) => (
              <li key={i}>
                <span>{p.text}</span>
                {p.field === "profile" ? <Link className="link" href="/conta" style={{ fontWeight: 700 }}>{tu(locale).probGo}</Link> : <button type="button" className="link" onClick={() => focusField(p.field)}>{tu(locale).probGo}</button>}
              </li>
            ))}
          </ul>}
        </section>
      )}

      {signing && (
        <section className="card sign-panel" aria-labelledby="cfm" style={{ borderColor: "var(--ring)" }}>
          <h2 id="cfm">{signing === "send" ? x.sendTitle : x.extendTitle}</h2>
          <p className="muted">{x.sendHelp}</p>
          {problems.some((p) => p.level === "warning") && <ul className="problems warn" style={{ margin: 0 }}>{problems.filter((p) => p.level === "warning").map((p, i) => <li key={i}>{p.text}</li>)}</ul>}
          <form className="stack" onSubmit={(e) => { e.preventDefault(); confirmSign(); }}>
            <div className="fields">
              <div className="f"><label htmlFor="pw">{x.sendPassword}</label><input id="pw" type="password" className="in" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required autoFocus /></div>
              {totp && <div className="f"><label htmlFor="otp">{tu(locale).otpLabel}</label><input id="otp" className="in num" inputMode="text" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value)} required maxLength={12} /><span className="hint">{tu(locale).otpHelp}</span></div>}
            </div>
            <div className="actions">
              <button className="btn btn-primary" disabled={busy || !pw || (totp && !otp)}>{x.sendConfirm}</button>
              <button type="button" className="btn btn-ghost" onClick={() => { setSigning(null); setPw(""); setOtp(""); }}>{t.cancel}</button>
            </div>
          </form>
        </section>
      )}

      {!draft && <div className="banner info">{t.locked}</div>}
      {!draft && !template && v.docHash && <ExternalSign proposalId={proposal.id} locale={locale} current={external} />}
      {v.status === "aceita" && acceptance && <div className="banner ok"><b>{t.acceptedBy(acceptance.name)}</b> · {dateFmt(locale, acceptance.signedAt, true)} · <a href={`/verificar/${acceptance.code}`}>{x.ver_title}</a></div>}
      {v.status === "recusada" && <div className="banner no">{t.declinedBecause}: {v.declineReason || "—"}</div>}

      <div className="tabs editor-tabs" role="group" aria-label={tu(locale).editorTabs}>
        {(["content", "document", "history"] as const).filter((k) => !template || k !== "history").map((k) => (
          <button key={k} type="button" className="tab" aria-pressed={tab === k} onClick={() => setTab(k)}>{k === "content" ? tu(locale).tabContent : k === "document" ? tu(locale).tabDocument : tu(locale).tabHistory}</button>
        ))}
      </div>

      <div className={`editor${inspectorOpen ? " has-inspector" : " no-inspector"}`} data-tab={tab}>
        <div className="editor-col">
          {!draft && (
            <>
              {link && (
                <Acc id="s-link" title={t.link} open={openId === "s-link"} onToggle={handleAccToggle}>
                  <div className="linkbox"><code data-testid="public-link">{link}</code><button className="btn btn-sm" onClick={copyLink}><Copy aria-hidden="true" />{copied ? t.linkCopied : t.copyLink}</button></div>
                  <div className="row">
                    {(v.status === "enviada" || v.status === "vista") && (
                      <>
                        <button
                          className="btn btn-sm btn-primary"
                          disabled={busy}
                          onClick={() => act(async () => { const res = await api<{ to: string }>(`/api/proposals/${proposal.id}/email`, "POST", { kind: "proposal" }); setMsg(tu(locale).emailSentTo(res.to)); })}
                        >
                          <Mail aria-hidden="true" />{tu(locale).sendByEmail}
                        </button>
                        <a
                          className="btn btn-sm"
                          href={whatsappUrl(proposal.client?.phone, follow)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle aria-hidden="true" />{tu(locale).whatsappSend}
                        </a>
                      </>
                    )}
                    <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => act(() => api(`/api/proposals/${proposal.id}/revoke`, "POST"))}>{t.revokeLink}</button>
                  </div>
                </Acc>
              )}
              {(v.status === "vista" || v.status === "enviada") && (
                <Acc id="s-fu" title={t.followUp} open={openId === "s-fu"} onToggle={handleAccToggle}>
                  <textarea className="in" defaultValue={follow} aria-label={t.followUp} />
                  <p className="hint">{t.followUpHelp}</p>
                </Acc>
              )}
              <Acc id="s-ver" title={t.versions} hint={String(proposal.versions.length)} open={openId === "s-ver"} onToggle={handleAccToggle}>
                <div className="row">
                  {(v.status === "enviada" || v.status === "vista" || v.status === "recusada" || v.status === "expirada") && <button className="btn" disabled={busy} onClick={() => act(() => api(`/api/proposals/${proposal.id}/version`, "POST"))}>{t.newVersion}</button>}
                  {(v.status === "expirada" || v.status === "enviada" || v.status === "vista") && <button className="btn" disabled={busy} onClick={() => { setMsg(""); setSigning("extend"); }}>{t.extendValidity}</button>}
                  <button className="btn" disabled={busy} onClick={() => act(async () => { const p = await api<{ id: string }>(`/api/proposals/${proposal.id}/duplicate`, "POST"); router.push(`/propostas/${p.id}`); })}>{t.duplicate}</button>
                </div>
                <ul className="timeline">{proposal.versions.map((x) => <li key={x.id}><span>{t.version} {x.version}</span><span className="row"><StatusPill status={x.status} locale={locale} /></span></li>)}</ul>
                {versionDiff && (
                  <div className="stack" style={{ gap: 6, paddingTop: 8, borderTop: "1px solid var(--fio)", fontSize: 13 }}>
                    <b>{tu(locale).diffTitle(versionDiff.fromVersion, versionDiff.toVersion)}</b>
                    <span className="num">
                      {formatMoney(versionDiff.diff.fromTotalCents, locale, data.currency)} → <b>{formatMoney(versionDiff.diff.toTotalCents, locale, data.currency)}</b>
                      {versionDiff.diff.deltaCents !== 0 && ` (${versionDiff.diff.deltaCents > 0 ? "+" : "−"}${formatMoney(Math.abs(versionDiff.diff.deltaCents), locale, data.currency)})`}
                    </span>
                    {versionDiff.diff.addedItems.length > 0 && <span style={{ color: "var(--ok)" }}>{tu(locale).diffAdded}: {versionDiff.diff.addedItems.join(", ")}</span>}
                    {versionDiff.diff.removedItems.length > 0 && <span style={{ color: "var(--falha)" }}>{tu(locale).diffRemoved}: {versionDiff.diff.removedItems.join(", ")}</span>}
                    {versionDiff.diff.changedItems.length > 0 && (
                      <span>{tu(locale).diffChanged}: {versionDiff.diff.changedItems.map((c) => `${c.name} (${formatMoney(c.fromCents, locale, data.currency)} → ${formatMoney(c.toCents, locale, data.currency)})`).join("; ")}</span>
                    )}
                    {versionDiff.diff.deltaCents === 0 && versionDiff.diff.addedItems.length === 0 && versionDiff.diff.removedItems.length === 0 && versionDiff.diff.changedItems.length === 0 && (
                      <span className="hint">{tu(locale).diffNoChanges}</span>
                    )}
                  </div>
                )}
              </Acc>
            </>
          )}

          {draft && (
            <>
              <Acc id="s-cl" title={t.clientSection} open={openId === "s-cl"} onToggle={handleAccToggle}>
                {template ? (
                  <div className="f"><label htmlFor="tplname">{tu(locale).templateName}</label><input id="tplname" className="in" value={tplTitle} maxLength={120} onChange={(e) => setTplTitle(e.target.value)} /><span className="hint">{tu(locale).templateHint}</span></div>
                ) : (<>
                <div className="f"><label htmlFor="client">{t.chooseClient}</label>
                  <Select id="client" field="client" invalid={bad("client")} ariaLabel={t.chooseClient} value={clientId} onChange={setClientId} createLabel={tu(locale).newClientOption} onCreate={() => setDialog("client")} options={[{ value: "", label: t.noClient }, ...clientList.map((c) => ({ value: c.id, label: c.company ? `${c.name} · ${c.company}` : c.name }))]} /></div>
                {clientId && !clientList.find((c) => c.id === clientId)?.email && <div className="row"><button type="button" className="btn btn-sm" onClick={() => setDialog("editClient")}>{tu(locale).editClientEmail}</button></div>}
                </>)}
                <div className="f"><label htmlFor="title">{t.proposalTitle}</label><input id="title" data-field="title" aria-invalid={bad("title")} className="in" value={data.title} maxLength={200} onChange={(e) => set("title", e.target.value)} /></div>
                <div className="f"><label htmlFor="scope">{t.scope}</label><textarea id="scope" className="in" value={data.scope} maxLength={8000} onChange={(e) => set("scope", e.target.value)} /></div>
              </Acc>

              <Acc id="s-ctx" title={x.secContext} hint={data.context.trim() ? "✓" : ""} open={openId === "s-ctx"} onToggle={handleAccToggle}>
                <div className="grid2">
                <div className="f"><label htmlFor="ctx">{x.ctxContext}</label><textarea id="ctx" className="in" value={data.context} maxLength={4000} onChange={(e) => set("context", e.target.value)} /><span className="hint">{x.ctxContextHelp}</span></div>
                <div className="f"><label htmlFor="obj">{x.ctxObjectives}</label><textarea id="obj" className="in" value={data.objectives} maxLength={4000} onChange={(e) => set("objectives", e.target.value)} /></div>
                </div>
                <div className="f"><label htmlFor="apr">{x.secApproach}</label><textarea id="apr" className="in" value={data.approach} maxLength={4000} onChange={(e) => set("approach", e.target.value)} /><span className="hint">{x.approachHelp}</span></div>
              </Acc>

              <Acc id="s-del" title={x.secDeliverables} hint={data.deliverables.trim() ? "✓" : ""} open={openId === "s-del"} onToggle={handleAccToggle}>
                <div className="grid2">
                <div className="f"><label htmlFor="dlv">{x.deliverablesLabel}</label><textarea id="dlv" className="in" value={data.deliverables} maxLength={4000} onChange={(e) => set("deliverables", e.target.value)} /></div>
                <div className="f"><label htmlFor="oos">{x.outOfScopeLabel}</label><textarea id="oos" className="in" value={data.outOfScope} maxLength={4000} onChange={(e) => set("outOfScope", e.target.value)} /></div>
                </div>
                <div className="f"><label htmlFor="asm">{x.assumptionsLabel}</label><textarea id="asm" className="in" value={data.assumptions} maxLength={4000} onChange={(e) => set("assumptions", e.target.value)} /></div>
              </Acc>

              <Acc id="s-ph" title={x.secPhases} hint={data.phases.length ? String(data.phases.length) : ""} open={openId === "s-ph"} onToggle={handleAccToggle}>
                {data.phases.map((ph, i) => (
                  <div className="itemrow" key={i}>
                    <div className="row" style={{ flexWrap: "nowrap" }}>
                      <input aria-label={`${x.phaseName} ${i + 1}`} data-field={`phases.${i}.name`} aria-invalid={bad(`phases.${i}.name`)} className="in" style={{ flex: 1 }} placeholder={x.phaseName} value={ph.name} maxLength={160} onChange={(e) => set("phases", data.phases.map((q, j) => (j === i ? { ...q, name: e.target.value } : q)))} />
                      <input aria-label={`${x.phaseDuration} ${i + 1}`} className="in" style={{ width: 150 }} placeholder={x.phaseDuration} value={ph.duration} maxLength={60} onChange={(e) => set("phases", data.phases.map((q, j) => (j === i ? { ...q, duration: e.target.value } : q)))} />
                      <button className="btn btn-sm btn-ghost" aria-label={`${x.removePhase} ${i + 1}`} onClick={() => set("phases", data.phases.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" /></button>
                    </div>
                    <input aria-label={`${x.phaseDesc} ${i + 1}`} className="in" placeholder={x.phaseDesc} value={ph.description} maxLength={1000} onChange={(e) => set("phases", data.phases.map((q, j) => (j === i ? { ...q, description: e.target.value } : q)))} />
                  </div>
                ))}
                <div className="row"><button className="btn" onClick={() => set("phases", [...data.phases, { name: "", duration: "", description: "" }])}><Plus aria-hidden="true" />{x.addPhase}</button></div>
              </Acc>

              <Acc id="s-it" title={t.valuesSection} hint={`${data.items.length}`} open={openId === "s-it"} onToggle={handleAccToggle}>
                {data.items.map((it, i) => (
                  <div className="itemrow" key={i} data-testid="item-row">
                    <div className="row" style={{ flexWrap: "nowrap" }}>
                      <input aria-label={`${t.itemName} ${i + 1}`} data-field={`items.${i}.name`} aria-invalid={bad(`items.${i}.name`)} className="in" style={{ flex: 1 }} value={it.name} maxLength={200} onChange={(e) => setItem(i, { name: e.target.value })} />
                      <button className="btn btn-sm btn-ghost" aria-label={`${t.delete} ${it.name || i + 1}`} onClick={() => set("items", data.items.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" /></button>
                    </div>
                    <input aria-label={`${t.description} ${i + 1}`} className="in" placeholder={t.description} value={it.description ?? ""} maxLength={1000} onChange={(e) => setItem(i, { description: e.target.value })} />
                    <div className="row" style={{ flexWrap: "nowrap" }}>
                      <input aria-label={`${x.itemGroup} ${i + 1}`} className="in" style={{ flex: 1 }} placeholder={x.itemGroup} value={it.group ?? ""} maxLength={120} onChange={(e) => setItem(i, { group: e.target.value })} />
                      <Checkbox checked={!!it.optional} onChange={(c) => setItem(i, { optional: c })}>{x.itemOptional}</Checkbox>
                    </div>
                    <div className="line" style={{ gridTemplateColumns: "72px 1fr 1.3fr" }}>
                      <QtyInput qtyH={it.qtyH} field={`items.${i}.qty`} invalid={bad(`items.${i}.qty`)} label={`${t.quantity} ${i + 1}`} onChange={(q) => setItem(i, { qtyH: q })} />
                      <input aria-label={`${t.unit} ${i + 1}`} className="in" placeholder={t.unit} value={it.unit ?? ""} maxLength={20} onChange={(e) => setItem(i, { unit: e.target.value })} />
                      <MoneyInput cents={it.priceCents} field={`items.${i}.price`} label={`${t.price} ${i + 1}`} locale={locale} onChange={(c) => setItem(i, { priceCents: c })} />
                    </div>
                    <div className="hint num" style={{ textAlign: "right" }}>{money(calc.lines[i]?.totalCents ?? 0)}</div>
                  </div>
                ))}
                <div className="row">
                  <Select ariaLabel={t.addFromCatalog} createLabel={tu(locale).newItemOption} onCreate={() => setDialog("item")} style={{ flex: 1, minWidth: 180 }} value={catalogPick} onChange={(v) => {
                    const c = catalogList.find((x) => x.id === v);
                    if (c) set("items", [...data.items, { name: c.name, description: c.description, unit: c.unit, group: "", optional: false, qtyH: 100, priceCents: c.priceCents }]);
                    setCatalogPick("");
                  }} options={[{ value: "", label: t.addFromCatalog }, ...catalogList.map((c) => ({ value: c.id, label: `${c.name} · ${formatMoney(c.priceCents, locale, data.currency)}` }))]} />
                  <button className="btn" onClick={() => set("items", [...data.items, { name: "", description: "", unit: "", group: "", optional: false, qtyH: 100, priceCents: 0 }])}><Plus aria-hidden="true" />{t.addBlank}</button>
                </div>

                <div className="grid2">
                  <div className="f"><label htmlFor="dtype">{t.discount}</label>
                    <Select id="dtype" ariaLabel={t.discount} value={disc.type} onChange={(v) => set("discount", v === "pct" ? { type: "pct", bp: 0 } : v === "fixed" ? { type: "fixed", cents: 0 } : { type: "none" })} options={[{ value: "none", label: t.discountNone }, { value: "pct", label: t.discountPct }, { value: "fixed", label: t.discountFixed }]} /></div>
                  {disc.type === "pct" && <div className="f"><label htmlFor="dval">{t.discount} (%)</label><PctInput id="dval" label={t.discount} bp={disc.bp} onChange={(bp) => set("discount", { type: "pct", bp })} /></div>}
                  {disc.type === "fixed" && <div className="f"><label htmlFor="dval">{t.discount}</label><MoneyInput id="dval" cents={disc.cents} locale={locale} onChange={(cents) => set("discount", { type: "fixed", cents })} /></div>}
                </div>
                <div className="grid2">
                  <div className="f"><label htmlFor="taxr">{t.taxRate}</label><PctInput id="taxr" label={t.taxRate} bp={data.tax.bp} onChange={(bp) => set("tax", { ...data.tax, bp })} /></div>
                  <div className="f"><label htmlFor="taxm">{t.tax}</label>
                    <Select id="taxm" ariaLabel={t.tax} value={data.tax.mode} onChange={(v) => set("tax", { ...data.tax, mode: v as "added" | "included" })} options={[{ value: "added", label: t.taxAdded }, { value: "included", label: t.taxIncluded }]} /></div>
                </div>

                <div className="totals num" data-testid="totals">
                  <div><span>{t.subtotal}</span><span>{money(calc.subtotalCents)}</span></div>
                  {calc.discountCents > 0 && <div><span>{t.discount}</span><span>− {money(calc.discountCents)}</span></div>}
                  {calc.taxCents > 0 && <div><span>{t.tax}</span><span>{data.tax.mode === "added" ? "+ " : ""}{money(calc.taxCents)}</span></div>}
                  <div className="grand"><span>{t.total}</span><span data-testid="total">{money(calc.totalCents)}</span></div>
                  {calc.optionalCents > 0 && <div className="muted"><span>{x.optionalTotal}</span><span>{money(calc.optionalCents)}</span></div>}
                  {data.installments > 1 && <div className="muted"><span>{t.installments}</span><span>{t.perInstallment(data.installments, money(calc.installments[0]))}</span></div>}
                </div>
              </Acc>

              <Acc id="s-cond" title={t.conditionsSection} open={openId === "s-cond"} onToggle={handleAccToggle}>
                <div className="grid2">
                  <div className="f"><label htmlFor="inst">{t.installments}</label><IntInput id="inst" ariaLabel={t.installments} min={1} max={48} value={data.installments} onChange={(n) => set("installments", n)} /></div>
                  <div className="f"><label htmlFor="valid">{t.validityDays}</label><IntInput id="valid" ariaLabel={t.validityDays} min={1} max={365} value={data.validityDays} onChange={(n) => set("validityDays", n)} /></div>
                  <div className="f"><label htmlFor="etype">{t.entry}</label>
                    <Select id="etype" ariaLabel={t.entry} value={entry.type} onChange={(v) => set("entry", v === "pct" ? { type: "pct", bp: 3000 } : v === "fixed" ? { type: "fixed", cents: 0 } : { type: "none" })} options={[{ value: "none", label: t.entryNone }, { value: "pct", label: t.discountPct }, { value: "fixed", label: t.discountFixed }]} /></div>
                  {entry.type === "pct" && <div className="f"><label htmlFor="eval">{t.entry} (%)</label><PctInput id="eval" label={t.entry} bp={entry.bp} onChange={(bp) => set("entry", { type: "pct", bp })} /></div>}
                  {entry.type === "fixed" && <div className="f"><label htmlFor="eval">{t.entry}</label><MoneyInput id="eval" cents={entry.cents} locale={locale} onChange={(cents) => set("entry", { type: "fixed", cents })} /></div>}
                </div>
                <div className="f"><label htmlFor="pnote">{x.paymentNoteLabel}</label><textarea id="pnote" className="in" value={data.paymentNote} maxLength={2000} onChange={(e) => set("paymentNote", e.target.value)} /><span className="hint">{x.paymentNoteHelp}</span></div>
                <div className="f"><label htmlFor="terms">{t.terms}</label><textarea id="terms" className="in" value={data.terms} maxLength={8000} onChange={(e) => set("terms", e.target.value)} /></div>
              </Acc>

              <Acc id="s-cls" title={x.secClauses} hint={data.clauses.length ? String(data.clauses.length) : ""} open={openId === "s-cls"} onToggle={handleAccToggle}>
                <p className="hint">{x.clauseReview}</p>
                {data.clauses.map((cl, i) => (
                  <div className="itemrow" key={i}>
                    <div className="row" style={{ flexWrap: "nowrap" }}>
                      <input aria-label={`${x.clauseTitle} ${i + 1}`} data-field={`clauses.${i}.title`} aria-invalid={bad(`clauses.${i}.title`)} className="in" style={{ flex: 1 }} placeholder={x.clauseTitle} value={cl.title} maxLength={160} onChange={(e) => set("clauses", data.clauses.map((q, j) => (j === i ? { ...q, title: e.target.value } : q)))} />
                      <button className="btn btn-sm btn-ghost" aria-label={`${x.removeClause} ${i + 1}`} onClick={() => set("clauses", data.clauses.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" /></button>
                    </div>
                    <textarea aria-label={`${x.clauseBody} ${i + 1}`} className="in" value={cl.body} maxLength={4000} onChange={(e) => set("clauses", data.clauses.map((q, j) => (j === i ? { ...q, body: e.target.value } : q)))} />
                  </div>
                ))}
                <div className="row">
                  <Select ariaLabel={x.clausePreset} style={{ flex: 1, minWidth: 180 }} value="" onChange={(v) => {
                    const pr = clausePresets[data.lang].find((q) => q.id === v);
                    if (pr) set("clauses", [...data.clauses, { title: pr.title, body: pr.body }]);
                  }} options={[{ value: "", label: x.clausePreset }, ...clausePresets[data.lang].map((q) => ({ value: q.id, label: q.title }))]} />
                  <button className="btn" onClick={() => set("clauses", [...data.clauses, { title: "", body: "" }])}><Plus aria-hidden="true" />{x.addClause}</button>
                </div>
              </Acc>

              <Acc id="s-nx" title={x.secNext} hint={data.nextSteps.trim() ? "✓" : ""} open={openId === "s-nx"} onToggle={handleAccToggle}>
                <div className="f"><label htmlFor="nxt">{x.nextStepsLabel}</label><textarea id="nxt" className="in" value={data.nextSteps} maxLength={3000} onChange={(e) => set("nextSteps", e.target.value)} /></div>
                <Checkbox checked={data.showAbout} onChange={(c) => set("showAbout", c)}>{x.showAbout}</Checkbox>
              </Acc>

              <Acc id="s-pdf" title={t.pdfSection} hint={`${{ en: "EN", "pt-BR": "PT", es: "ES" }[data.lang]} · ${data.currency} · ${data.palette === "tinta" ? t.paletteDark : t.paletteMain}`} open={openId === "s-pdf"} onToggle={handleAccToggle}>
                <div className="row">
                  <div className="stack" style={{ gap: 6 }}><span className="lbl">{t.language}</span>
                    <div className="seg" role="group" aria-label={t.language}>
                      <button aria-pressed={data.lang === "pt-BR"} aria-label="BR — Português (Brasil)" onClick={() => setLang("pt-BR")}><Flag locale="pt-BR" />BR</button>
                      <button aria-pressed={data.lang === "en"} aria-label="EN — English (US)" onClick={() => setLang("en")}><Flag locale="en" />EN</button>
                      <button aria-pressed={data.lang === "es"} aria-label="ES — Español" onClick={() => setLang("es")}><Flag locale="es" />ES</button>
                    </div></div>
                  <div className="stack" style={{ gap: 6 }}><span className="lbl">{tu(locale).currencyLabel}</span>
                    <div className="seg" role="group" aria-label={tu(locale).currencyLabel}>
                      <button aria-pressed={data.currency === "BRL"} onClick={() => set("currency", "BRL")}>R$ BRL</button>
                      <button aria-pressed={data.currency === "USD"} onClick={() => set("currency", "USD")}>US$ USD</button>
                    </div></div>
                  <div className="stack" style={{ gap: 6 }}><span className="lbl">{t.palette}</span>
                    <div className="seg" role="group" aria-label={t.palette}>
                      <button aria-pressed={data.palette === "papel"} onClick={() => set("palette", "papel")}>{t.paletteMain}</button>
                      <button aria-pressed={data.palette === "tinta"} onClick={() => set("palette", "tinta")}>{t.paletteDark}</button>
                    </div></div>
                </div>
                <p className="hint">{t.sendHelp}</p>
              </Acc>
            </>
          )}

          {v.status === "aceita" && !template && charges.length > 0 && (
        <div className="hist"><ChargesPanel
          charges={charges}
          locale={locale}
          providerReady={providerReady}
          meta={{
            proposalNumber: proposal.number,
            proposalTitle: data.title,
            clientName: doc.clientName,
            issuerName: doc.issuerName,
          }}
        /></div>
      )}
          {!template && <AttachmentsPanel proposalId={proposal.id} initial={attachments} locale={locale} />}

          {!template && <section className="card stack hist" aria-labelledby="hist">
            <h2 id="hist">{t.history}</h2>
            <ul className="timeline">
              {events.map((e) => <li key={e.id}><span>{(t as unknown as Record<string, string>)[`ev_${e.type}`] ?? e.type}{e.version ? ` (v${e.version})` : ""}</span><span className="hint num">{dateFmt(locale, e.at, true)}</span></li>)}
            </ul>
          </section>}

          {!template && (comments.length > 0 || !draft) && (
            <section className="card stack hist" aria-labelledby="cm">
              <h2 id="cm">{t.comments}</h2>
              {comments.length === 0 ? (
                <p className="hint" style={{ margin: 0 }}>{t.noComments}</p>
              ) : (
                <ul className="timeline">{comments.map((c, i) => <li key={i}><span><b>{c.author}</b>: {c.body}</span><span className="hint num">{dateFmt(locale, c.at, true)}</span></li>)}</ul>
              )}
              <form
                className="row"
                style={{ gap: 8 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!replyText.trim()) return;
                  void act(() => api(`/api/proposals/${proposal.id}/comment`, "POST", { body: replyText }), () => setReplyText(""));
                }}
              >
                <input
                  aria-label={tu(locale).replySend}
                  className="in"
                  style={{ flex: 1, minWidth: 180 }}
                  placeholder={tu(locale).replyPlaceholder}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  maxLength={2000}
                />
                <button type="submit" className="btn btn-sm" disabled={busy || !replyText.trim()}>{tu(locale).replySend}</button>
              </form>
            </section>
          )}

          {!template && <section className="card stack" aria-labelledby="more">
            <h2 id="more">{t.saveAsTemplate}</h2>
            <div className="row">
              <input aria-label={t.templateName} className="in" style={{ flex: 1, minWidth: 180 }} placeholder={t.templateName} value={tplName} onChange={(e) => setTplName(e.target.value)} />
              <button className="btn" disabled={busy || !tplName.trim()} onClick={() => act(() => api(`/api/proposals/${proposal.id}/template`, "POST", { name: tplName }), () => setTplName(""))}>{t.saveAsTemplate}</button>
            </div>
            {draft && proposal.versions.length === 1 && <div className="row"><button className="btn btn-danger btn-sm" onClick={() => setAskDelete(true)}>{t.delete}</button></div>}
            <ConfirmDialog
              open={askDelete}
              title={tu(locale).confirmTitle}
              message={t.confirmDelete}
              confirmLabel={t.delete}
              cancelLabel={t.cancel}
              danger
              busy={busy}
              onConfirm={async () => { setAskDelete(false); await act(async () => { await api(`/api/proposals/${proposal.id}`, "DELETE"); router.push("/propostas"); }); }}
              onCancel={() => setAskDelete(false)}
            />
          </section>}
        </div>

        <div className="editor-sheet">
          <PdfPreview doc={doc} locale={locale} onBlob={(b) => setBlob(b)} />
        </div>

        {inspectorOpen && (
          <aside className="editor-inspector card stack" aria-label={tu(locale).inspectorLabel}>
            <div className="inspector-head">
              <b>{tu(locale).closingSummary}</b>
              <span className="hint num">#{proposal.number} · v{v.version}</span>
            </div>
            <div className="inspector-total">
              <span className="hint">{t.total}</span>
              <b className="num" data-testid="inspector-total">{formatMoney(calc.totalCents, data.lang, data.currency)}</b>
            </div>
            <dl className="inspector-kv num">
              <div><dt>{t.subtotal}</dt><dd>{formatMoney(calc.subtotalCents, data.lang, data.currency)}</dd></div>
              {calc.discountCents > 0 && <div><dt>{t.discount}</dt><dd>− {formatMoney(calc.discountCents, data.lang, data.currency)}</dd></div>}
              {calc.taxCents > 0 && <div><dt>{t.tax}</dt><dd>{formatMoney(calc.taxCents, data.lang, data.currency)}</dd></div>}
              <div><dt>{t.installments}</dt><dd>{data.installments}×</dd></div>
              <div><dt>{t.validityDays}</dt><dd>{data.validityDays}d</dd></div>
            </dl>
            {calc.installments.length > 0 && (
              <div className="stack" style={{ gap: 6 }}>
                <span className="lbl">{tu(locale).installmentSchedule}</span>
                <ol className="inspector-inst num">
                  {calc.installments.slice(0, 6).map((amt, idx) => (
                    <li key={idx}>
                      <span>{idx + 1}/{calc.installments.length}</span>
                      <b>{formatMoney(amt, data.lang, data.currency)}</b>
                    </li>
                  ))}
                  {calc.installments.length > 6 && (
                    <li className="hint"><span>+{calc.installments.length - 6}</span><span>…</span></li>
                  )}
                </ol>
              </div>
            )}
            {draft && (
              <div className="stack" style={{ gap: 6, paddingTop: 8, borderTop: "1px solid var(--fio)" }}>
                <span className="lbl">{tu(locale).quickJump}</span>
                <div className="inspector-jumps">
                  <button type="button" className="chip" onClick={() => openSection("s-cl")}>{t.clientSection}</button>
                  <button type="button" className="chip" onClick={() => openSection("s-it")}>{t.valuesSection}</button>
                  <button type="button" className="chip" onClick={() => openSection("s-cond")}>{t.conditionsSection}</button>
                  <button type="button" className="chip" onClick={() => openSection("s-pdf")}>{t.pdfSection}</button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
      <ClientDialog locale={locale} open={dialog === "client" || dialog === "editClient"} editId={dialog === "editClient" ? clientId : undefined} onClose={() => setDialog(null)}
        onSaved={(c) => { setClientList((l) => [...l.filter((x) => x.id !== c.id), c]); setClientId(c.id); }} />
      <CatalogDialog locale={locale} open={dialog === "item"} onClose={() => setDialog(null)}
        onSaved={(c) => { setCatalogList((l) => [...l, c]); set("items", [...data.items, { name: c.name, description: c.description, unit: c.unit, group: "", optional: false, qtyH: 100, priceCents: c.priceCents }]); }} />
    </div>
  );
}

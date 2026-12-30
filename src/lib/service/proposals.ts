import { tm } from "@/lib/i18n-mail";
import { signedToken } from "./access";
import type { Db } from "@/lib/db";
import { tx } from "@/lib/db";
import { addDays, nowIso } from "@/lib/clock";
import { canonical, newId, sha256 } from "@/lib/crypto";
import { applySelectedOptionals, calculateData } from "@/lib/money";
import { diffVersions, type VersionDiff } from "@/lib/diff";
import { assertTransition, canTransition, isOpen, TransitionError, type Status } from "@/lib/status";
import { draftDataSchema, emptyData, proposalDataSchema, type ProposalData, type Snapshot, type StoredData, type VersionRow, type Locale } from "@/lib/types";
import { AppError, badRequest, conflict, notFound } from "./errors";
import { isTaxId } from "@/lib/br";
import { verifyPassword } from "./auth";
import { requireOtp } from "./totp";
import { consumeChallenge, listSignatures, recordSignature, requestClientCode, METHOD_CLIENT, METHOD_ISSUER, METHOD_ISSUER_TOTP } from "./signatures";
import { notifyOwner } from "./notifications";
import { ensureChargesForAcceptedVersion } from "./charges";

export type VersionView = {
  id: string; version: number; status: Status; data: StoredData; totalCents: number; selectedOptionals: number[]; token: string | null; docHash: string | null; legacyRender?: boolean;
  declineReason: string | null; createdAt: string; updatedAt: string; sentAt: string | null; expiresAt: string | null;
  viewedAt: string | null; respondedAt: string | null;
};
export type ProposalView = {
  id: string; number: number; createdAt: string;
  client: { id: string; name: string; company: string; email: string; phone: string } | null;
  latest: VersionView; versions: { id: string; version: number; status: Status; sentAt: string | null }[];
  viewCount: number; lastViewedAt: string | null;
};
export type EventView = { id: number; type: string; version: number | null; meta: Record<string, unknown>; at: string };

const parseSel = (raw?: string): number[] => {
  try { const a = JSON.parse(raw || "[]"); return Array.isArray(a) ? a.filter((x) => Number.isInteger(x) && x >= 0) : []; } catch { return []; }
};

const toVersion = (r: VersionRow): VersionView => ({
  id: r.id, version: r.version, status: r.status, data: JSON.parse(r.data) as StoredData, totalCents: r.total_cents, selectedOptionals: parseSel(r.selected_optionals), token: r.token,
  docHash: r.doc_hash, legacyRender: r.status !== "rascunho" && r.render_style !== 2, declineReason: r.decline_reason, createdAt: r.created_at, updatedAt: r.updated_at, sentAt: r.sent_at,
  expiresAt: r.expires_at, viewedAt: r.viewed_at, respondedAt: r.responded_at,
});

export function logEvent(db: Db, proposalId: string, versionId: string | null, type: string, meta: Record<string, unknown> = {}): void {
  db.prepare("INSERT INTO events (proposal_id, version_id, type, meta, at) VALUES (?,?,?,?,?)").run(proposalId, versionId, type, JSON.stringify(meta), nowIso());
}

export const totalOf = (d: ProposalData): number =>
  calculateData(d).totalCents;

/** Marca como expiradas as versões abertas cujo prazo passou. Roda no job e a cada leitura. */
export function expireDue(db: Db, workspaceId?: string): number {
  const at = nowIso();
  const rows = db
    .prepare(
      `SELECT v.id, v.proposal_id FROM versions v JOIN proposals p ON p.id = v.proposal_id
       WHERE v.status IN ('enviada','vista') AND v.expires_at IS NOT NULL AND v.expires_at < ? ${workspaceId ? "AND p.workspace_id = ?" : ""}`,
    )
    .all(...(workspaceId ? [at, workspaceId] : [at])) as { id: string; proposal_id: string }[];
  for (const r of rows) {
    db.prepare("UPDATE versions SET status='expirada', updated_at=? WHERE id=? AND status IN ('enviada','vista')").run(at, r.id);
    logEvent(db, r.proposal_id, r.id, "expired");
  }
  return rows.length;
}

export function ownedProposal(db: Db, ws: string, id: string) {
  const p = db.prepare("SELECT * FROM proposals WHERE id=? AND workspace_id=?").get(id, ws) as { id: string; number: number; client_id: string | null; created_at: string } | undefined;
  if (!p) throw notFound();
  return p;
}

export function latestRow(db: Db, proposalId: string): VersionRow {
  return db.prepare("SELECT * FROM versions WHERE proposal_id=? ORDER BY version DESC LIMIT 1").get(proposalId) as VersionRow;
}

export function createProposal(db: Db, ws: string, input: { clientId?: string | null; data?: ProposalData; locale: Locale }): ProposalView {
  return tx(db, () => {
    if (input.clientId) assertClient(db, ws, input.clientId);
    const data = input.data ?? emptyData(input.locale);
    const parsed = draftDataSchema.parse(data);
    const at = nowIso();
    const seq = (db.prepare("UPDATE workspaces SET proposal_seq = proposal_seq + 1 WHERE id=? RETURNING proposal_seq").get(ws) as { proposal_seq: number }).proposal_seq;
    const pid = newId();
    db.prepare("INSERT INTO proposals (id, workspace_id, client_id, number, created_at) VALUES (?,?,?,?,?)").run(pid, ws, input.clientId ?? null, seq, at);
    const vid = newId();
    db.prepare("INSERT INTO versions (id, proposal_id, version, status, data, total_cents, created_at, updated_at) VALUES (?,?,1,'rascunho',?,?,?,?)").run(vid, pid, JSON.stringify(parsed), totalOf(parsed), at, at);
    logEvent(db, pid, vid, "created");
    return getProposal(db, ws, pid);
  });
}

function assertClient(db: Db, ws: string, clientId: string) {
  if (!db.prepare("SELECT 1 FROM clients WHERE id=? AND workspace_id=?").get(clientId, ws)) throw badRequest("client_invalid");
}

export function getProposal(db: Db, ws: string, id: string): ProposalView {
  expireDue(db, ws);
  const p = ownedProposal(db, ws, id);
  const client = p.client_id
    ? (db.prepare("SELECT id, name, company, email, phone FROM clients WHERE id=?").get(p.client_id) as ProposalView["client"])
    : null;
  const versions = db.prepare("SELECT id, version, status, sent_at FROM versions WHERE proposal_id=? ORDER BY version DESC").all(id) as { id: string; version: number; status: Status; sent_at: string | null }[];
  const latest = toVersion(latestRow(db, id));
  const vs = db
    .prepare("SELECT count(*) AS n, max(at) AS lastAt FROM events WHERE proposal_id=? AND version_id=? AND type IN ('viewed','opened')")
    .get(id, latest.id) as { n: number; lastAt: string | null };
  return {
    id: p.id, number: p.number, createdAt: p.created_at, client,
    latest,
    versions: versions.map((v) => ({ id: v.id, version: v.version, status: v.status, sentAt: v.sent_at })),
    viewCount: vs.n,
    lastViewedAt: vs.lastAt ?? latest.viewedAt,
  };
}

export function getVersion(db: Db, ws: string, proposalId: string, version: number): VersionView {
  ownedProposal(db, ws, proposalId);
  const r = db.prepare("SELECT * FROM versions WHERE proposal_id=? AND version=?").get(proposalId, version) as VersionRow | undefined;
  if (!r) throw notFound();
  return toVersion(r);
}

export type ListItem = {
  id: string; number: number; title: string; clientName: string; version: number; status: Status; totalCents: number;
  expiresAt: string | null; sentAt: string | null; viewedAt: string | null; updatedAt: string; lang: Locale; currency: string;
};

export function listProposals(db: Db, ws: string): ListItem[] {
  expireDue(db, ws);
  const rows = db
    .prepare(
      `SELECT p.id, p.number, c.name AS client_name, c.company, v.version, v.status, v.total_cents, v.expires_at, v.sent_at, v.viewed_at, v.updated_at, v.data
       FROM proposals p
       JOIN versions v ON v.proposal_id = p.id AND v.version = (SELECT max(version) FROM versions WHERE proposal_id = p.id)
       LEFT JOIN clients c ON c.id = p.client_id
       WHERE p.workspace_id = ? ORDER BY v.updated_at DESC`,
    )
    .all(ws) as Record<string, any>[]
  return rows.map((r) => {
    const d = JSON.parse(r.data) as StoredData;
    return {
      id: r.id, number: r.number, title: d.title, clientName: r.client_name ?? "", version: r.version, status: r.status, totalCents: r.total_cents,
      expiresAt: r.expires_at, sentAt: r.sent_at, viewedAt: r.viewed_at, updatedAt: r.updated_at, lang: d.lang, currency: d.currency ?? "BRL",
    };
  });
}

export type ListQuery = { q?: string; status?: string; page?: number; size?: number };
const likeArg = (q: string) => `%${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Página de propostas com busca e filtro no SQL: nunca lê a lista inteira. */
export function listProposalsPage(db: Db, ws: string, { q = "", status = "", page = 1, size = 20 }: ListQuery): { items: ListItem[]; total: number; counts: Record<string, number> } {
  expireDue(db, ws);
  const latest = "v.version = (SELECT max(version) FROM versions WHERE proposal_id = p.id)";
  const from = `FROM proposals p JOIN versions v ON v.proposal_id = p.id AND ${latest} LEFT JOIN clients c ON c.id = p.client_id WHERE p.workspace_id = ?`;
  const where: string[] = []; const args: (string | number)[] = [ws];
  if (status) { where.push("v.status = ?"); args.push(status); }
  if (q.trim()) { where.push("(lower(json_extract(v.data,'$.title')) LIKE ? ESCAPE '\\' OR lower(c.name) LIKE ? ESCAPE '\\' OR lower(c.company) LIKE ? ESCAPE '\\')"); const l = likeArg(q.trim()); args.push(l, l, l); }
  const cond = where.length ? ` AND ${where.join(" AND ")}` : "";
  const total = (db.prepare(`SELECT count(*) AS n ${from}${cond}`).get(...args) as { n: number }).n;
  const rows = db.prepare(
    `SELECT p.id, p.number, c.name AS client_name, v.version, v.status, v.total_cents, v.expires_at, v.sent_at, v.viewed_at, v.updated_at, json_extract(v.data,'$.title') AS title, json_extract(v.data,'$.lang') AS lang, COALESCE(json_extract(v.data,'$.currency'), 'BRL') AS currency ${from}${cond} ORDER BY v.updated_at DESC LIMIT ? OFFSET ?`,
  ).all(...args, size, (Math.max(1, page) - 1) * size) as Record<string, any>[];
  const counts: Record<string, number> = {};
  for (const r of db.prepare(`SELECT v.status AS s, count(*) AS n ${from} GROUP BY v.status`).all(ws) as { s: string; n: number }[]) counts[r.s] = r.n;
  return {
    total, counts,
    items: rows.map((r) => ({ id: r.id, number: r.number, title: r.title ?? "", clientName: r.client_name ?? "", version: r.version, status: r.status, totalCents: r.total_cents, expiresAt: r.expires_at, sentAt: r.sent_at, viewedAt: r.viewed_at, updatedAt: r.updated_at, lang: r.lang ?? "pt-BR", currency: r.currency ?? "BRL" })),
  };
}

/** Atualiza o rascunho. Versão enviada é imutável: 409. */
export function updateDraft(db: Db, ws: string, id: string, input: { data: ProposalData; clientId?: string | null }): ProposalView {
  return tx(db, () => {
    ownedProposal(db, ws, id);
    const v = latestRow(db, id);
    if (v.status !== "rascunho") throw conflict("version_locked", "A versão enviada não pode ser editada; abra uma nova versão.");
    const parsed = draftDataSchema.parse(input.data);
    if (input.clientId !== undefined) {
      if (input.clientId) assertClient(db, ws, input.clientId);
      db.prepare("UPDATE proposals SET client_id=? WHERE id=?").run(input.clientId, id);
    }
    db.prepare("UPDATE versions SET data=?, total_cents=?, updated_at=? WHERE id=?").run(JSON.stringify(parsed), totalOf(parsed), nowIso(), v.id);
    return getProposal(db, ws, id);
  });
}

export function docHash(number: number, version: number, data: StoredData): string {
  return sha256(canonical({ number, version, data }));
}

/**
 * Envia a versão: a pessoa dona da conta a assina (confirmando a senha) e o link do cliente é gerado.
 * A assinatura do emissor cobre o hash do documento exatamente como ele sai daqui.
 */
export function sendVersion(db: Db, ws: string, id: string, auth: { userId: string; password: string; otp?: string; ip: string; userAgent: string }): ProposalView {
  return tx(db, () => {
    const p = ownedProposal(db, ws, id);
    const v = latestRow(db, id);
    try {
      assertTransition(v.status, "enviada");
    } catch (e) {
      if (e instanceof TransitionError) throw conflict("invalid_transition", e.message);
      throw e;
    }
    if (v.status === "expirada") throw conflict("use_extend", "Para reenviar uma proposta vencida, use prorrogar.");
    const data = JSON.parse(v.data) as StoredData;
    if (!p.client_id) throw badRequest("client_required");
    if (data.items.filter((i) => !i.optional).length === 0) throw badRequest("items_required");
    if (!proposalDataSchema.safeParse({ ...data, snapshot: undefined }).success) throw badRequest("fields_missing");
    const client = db.prepare("SELECT name, company, email, document FROM clients WHERE id=?").get(p.client_id) as NonNullable<Snapshot["client"]> & { document: string };
    if (!client.email) throw badRequest("client_email_required");
    const w = db.prepare("SELECT name, issuer_email AS email, legal_name AS legalName, document, phone, website, address, about, logo FROM workspaces WHERE id=?").get(ws) as NonNullable<Snapshot["issuer"]> & { legalName: string; document: string };
    if (!w.legalName.trim() || !isTaxId(w.document)) throw badRequest("issuer_incomplete");
    const user = db.prepare("SELECT email, password_hash FROM users WHERE id=? AND workspace_id=?").get(auth.userId, ws) as { email: string; password_hash: string } | undefined;
    if (!user || !verifyPassword(auth.password, user.password_hash)) throw new AppError(403, "password_wrong");
    const usedOtp = requireOtp(db, auth.userId, auth.otp);
    data.snapshot = { client, issuer: w };
    const at = nowIso();
    const hash = docHash(p.number, v.version, data);
    db.prepare("UPDATE versions SET status='enviada', render_style=2, data=?, token=?, doc_hash=?, sent_at=?, expires_at=?, updated_at=? WHERE id=?").run(
      JSON.stringify(data), signedToken(), hash, at, addDays(at, data.validityDays), at, v.id,
    );
    recordSignature(db, { versionId: v.id, role: "issuer", name: w.legalName, document: w.document, email: user.email, method: usedOtp ? METHOD_ISSUER_TOTP : METHOD_ISSUER, ip: auth.ip, userAgent: auth.userAgent, docHash: hash, proposalNumber: p.number, version: v.version });
    logEvent(db, id, v.id, "sent", { validityDays: data.validityDays });
    logEvent(db, id, v.id, "signed_issuer");
    return getProposal(db, ws, id);
  });
}

/** Abre a próxima versão como rascunho. Só a partir de enviada, vista, recusada ou expirada. */
export function newVersion(db: Db, ws: string, id: string): ProposalView {
  return tx(db, () => {
    ownedProposal(db, ws, id);
    const v = latestRow(db, id);
    if (v.status === "rascunho") throw conflict("already_draft");
    if (v.status === "aceita") throw conflict("accepted_locked", "Proposta aceita não tem nova versão; duplique-a.");
    const data = JSON.parse(v.data) as StoredData;
    delete data.snapshot;
    const at = nowIso();
    const nid = newId();
    db.prepare("INSERT INTO versions (id, proposal_id, version, status, data, total_cents, created_at, updated_at) VALUES (?,?,?,'rascunho',?,?,?,?)").run(nid, id, v.version + 1, JSON.stringify(data), v.total_cents, at, at);
    logEvent(db, id, nid, "version_created", { from: v.version });
    return getProposal(db, ws, id);
  });
}

/** Prorrogar: proposta expirada vira nova versão já enviada, com nova validade. */
export function extendValidity(db: Db, ws: string, id: string, days: number | undefined, auth: { userId: string; password: string; otp?: string; ip: string; userAgent: string }): ProposalView {
  return tx(db, () => {
    ownedProposal(db, ws, id);
    expireDue(db, ws);
    const v = latestRow(db, id);
    if (!(v.status === "expirada" || v.status === "enviada" || v.status === "vista")) throw conflict("not_extendable");
    newVersion(db, ws, id);
    if (days) {
      const nv = latestRow(db, id);
      const d = JSON.parse(nv.data) as StoredData;
      d.validityDays = days;
      db.prepare("UPDATE versions SET data=? WHERE id=?").run(JSON.stringify(d), nv.id);
    }
    // enviada/vista também ganham v+1 enviada: a anterior fica substituída (o link antigo mostra aviso)
    return sendVersion(db, ws, id, auth);
  });
}

export function duplicateProposal(db: Db, ws: string, id: string, locale: Locale): ProposalView {
  const p = ownedProposal(db, ws, id);
  const v = latestRow(db, id);
  const data = JSON.parse(v.data) as StoredData;
  delete data.snapshot;
  data.title = `${data.title} (${tm(locale).copy})`;
  return createProposal(db, ws, { clientId: p.client_id, data, locale });
}

export function deleteDraft(db: Db, ws: string, id: string): void {
  tx(db, () => {
    ownedProposal(db, ws, id);
    const versions = db.prepare("SELECT status FROM versions WHERE proposal_id=?").all(id) as { status: Status }[];
    if (versions.some((x) => x.status !== "rascunho")) throw conflict("not_draft", "Só rascunhos que nunca foram enviados podem ser excluídos.");
    db.prepare("DELETE FROM proposals WHERE id=?").run(id);
  });
}

export function listEvents(db: Db, ws: string, id: string): EventView[] {
  ownedProposal(db, ws, id);
  const rows = db
    .prepare("SELECT e.id, e.type, e.meta, e.at, v.version FROM events e LEFT JOIN versions v ON v.id = e.version_id WHERE e.proposal_id=? ORDER BY e.id DESC")
    .all(id) as { id: number; type: string; meta: string; at: string; version: number | null }[];
  return rows.map((r) => ({ id: r.id, type: r.type, version: r.version, meta: JSON.parse(r.meta), at: r.at }));
}

export function listComments(db: Db, ws: string, id: string): { version: number; author: string; body: string; at: string }[] {
  ownedProposal(db, ws, id);
  return db
    .prepare("SELECT v.version, c.author, c.body, c.created_at AS at FROM comments c JOIN versions v ON v.id=c.version_id WHERE v.proposal_id=? ORDER BY c.id DESC")
    .all(id) as { version: number; author: string; body: string; at: string }[];
}

/** Emissor responde comentários direto na proposta (aparece também no link público). */
export function replyComment(db: Db, ws: string, proposalId: string, input: { body: string }): { version: number; author: string; body: string; at: string } {
  return tx(db, () => {
    ownedProposal(db, ws, proposalId);
    const body = input.body.trim();
    if (body.length < 1 || body.length > 2000) throw badRequest("comment_invalid");
    const v = latestRow(db, proposalId);
    const w = db.prepare("SELECT name FROM workspaces WHERE id=?").get(ws) as { name: string } | undefined;
    const author = w?.name?.trim() || "Edrin";
    const at = nowIso();
    db.prepare("INSERT INTO comments (version_id, author, body, created_at) VALUES (?,?,?,?)").run(v.id, author, body, at);
    logEvent(db, proposalId, v.id, "replied", { author });
    return { version: v.version, author, body, at };
  });
}

/** Compara a última versão da proposta com a versão imediatamente anterior. */
export function latestVersionDiff(db: Db, ws: string, proposalId: string): { fromVersion: number; toVersion: number; diff: VersionDiff } | null {
  ownedProposal(db, ws, proposalId);
  const rows = db
    .prepare("SELECT version, data FROM versions WHERE proposal_id=? ORDER BY version DESC LIMIT 2")
    .all(proposalId) as { version: number; data: string }[];
  if (rows.length < 2) return null;
  const [toRow, fromRow] = rows;
  return {
    fromVersion: fromRow.version,
    toVersion: toRow.version,
    diff: diffVersions(JSON.parse(fromRow.data) as StoredData, JSON.parse(toRow.data) as StoredData),
  };
}

// ---- Lado do cliente (link público) ----

type SignatureViewT = ReturnType<typeof listSignatures>[number];
export type PublicView =
  | { kind: "ok"; proposalId: string; proposalNumber: number; version: VersionView; superseded: boolean; acceptance: { name: string; at: string } | null; signatures: SignatureViewT[]; comments: { author: string; body: string; at: string }[]; canRespond: boolean }
  | { kind: "missing" };

function byToken(db: Db, token: string) {
  const v = db.prepare("SELECT v.*, p.number AS pnumber, p.id AS pid, p.workspace_id AS ws FROM versions v JOIN proposals p ON p.id=v.proposal_id WHERE v.token=?").get(token) as (VersionRow & { pnumber: number; pid: string; ws: string }) | undefined;
  return v;
}

export function openPublic(db: Db, token: string, opts: { countView: boolean; ipHash?: string }): PublicView {
  const row = byToken(db, token);
  if (!row) return { kind: "missing" };
  expireDue(db, row.ws);
  let cur = byToken(db, token)!;
  if (opts.countView && cur.status === "enviada") {
    const at = nowIso();
    db.prepare("UPDATE versions SET status='vista', viewed_at=?, updated_at=? WHERE id=? AND status='enviada'").run(at, at, cur.id);
    logEvent(db, cur.pid, cur.id, "viewed");
    const d = JSON.parse(cur.data) as StoredData;
    const who = d.snapshot?.client.name || tm(d.lang).client;
    notifyOwner(db, cur.ws, {
      proposalId: cur.pid,
      type: "viewed",
      title: tm(d.lang).viewedTitle(cur.pnumber, who),
      body: tm(d.lang).viewedBody(d.title, cur.version),
    });
    cur = byToken(db, token)!;
  } else if (opts.countView && cur.status === "vista") {
    const last = db
      .prepare("SELECT at FROM events WHERE proposal_id=? AND version_id=? AND type IN ('viewed','opened') ORDER BY id DESC LIMIT 1")
      .get(cur.pid, cur.id) as { at: string } | undefined;
    const elapsedMs = last ? Date.parse(nowIso()) - Date.parse(last.at) : Infinity;
    if (elapsedMs >= 60_000) logEvent(db, cur.pid, cur.id, "opened");
  }
  const latest = latestRow(db, cur.pid);
  const superseded = latest.version > cur.version;
  const signatures = listSignatures(db, cur.id);
  const accSig = signatures.find((x) => x.role === "client");
  const comments = db.prepare("SELECT author, body, created_at AS at FROM comments WHERE version_id=? ORDER BY id").all(cur.id) as { author: string; body: string; at: string }[];
  return {
    kind: "ok", proposalId: cur.pid, proposalNumber: cur.pnumber, version: toVersion(cur), superseded,
    acceptance: accSig ? { name: accSig.name, at: accSig.signedAt } : null, signatures, comments,
    canRespond: !superseded && isOpen(cur.status),
  };
}

export type RespondResult = { status: Status; acceptedAt?: string; docHash?: string };

/** Dados para pedir o código de assinatura: a versão precisa estar aberta e ser a mais recente. */
export async function requestSignatureCode(db: Db, token: string, input: { name: string; document: string }): Promise<{ challengeId: string; emailMasked: string }> {
  const row = byToken(db, token);
  if (!row) throw notFound();
  expireDue(db, row.ws);
  const cur = byToken(db, token)!;
  if (latestRow(db, cur.pid).version > cur.version) throw conflict("superseded", "Há uma versão mais nova desta proposta.");
  if (!canTransition(cur.status, "aceita")) throw conflict("not_open", `Esta proposta está ${cur.status}.`);
  const data = JSON.parse(cur.data) as StoredData;
  return requestClientCode(db, { id: cur.id, lang: data.lang, status: cur.status, doc_hash: cur.doc_hash, pnumber: cur.pnumber, version: cur.version, client: { name: data.snapshot?.client.name ?? "", email: data.snapshot?.client.email ?? "" } }, input);
}

/** Assina como cliente: confere o código enviado ao e-mail da proposta, grava a assinatura com selo e aceita. */
export function acceptPublic(db: Db, token: string, input: { challengeId: string; code: string; consent: boolean; selectedOptionals?: number[]; ip: string; userAgent: string }): RespondResult {
  return tx(db, () => {
    const row = byToken(db, token);
    if (!row) throw notFound();
    expireDue(db, row.ws);
    const cur = byToken(db, token)!;
    if (cur.status === "aceita") {
      const sig = listSignatures(db, cur.id).find((x) => x.role === "client");
      return { status: "aceita" as Status, acceptedAt: sig?.signedAt, docHash: cur.doc_hash as string }; // idempotente
    }
    if (!input.consent) throw badRequest("consent_required");
    if (latestRow(db, cur.pid).version > cur.version) throw conflict("superseded", "Há uma versão mais nova desta proposta.");
    if (!canTransition(cur.status, "aceita")) throw conflict("not_open", `Esta proposta está ${cur.status}.`);
    const who = consumeChallenge(db, cur.id, input.challengeId, input.code);
    const at = nowIso();
    const hash = cur.doc_hash as string;
    const d = JSON.parse(cur.data) as StoredData;
    const validOpt = [...new Set((input.selectedOptionals ?? []).filter((i) => Number.isInteger(i) && i >= 0 && i < d.items.length && d.items[i].optional))].sort((a, b) => a - b);
    const finalTotal = validOpt.length ? calculateData(applySelectedOptionals(d, validOpt)).totalCents : cur.total_cents;
    db.prepare("UPDATE versions SET status='aceita', selected_optionals=?, total_cents=?, responded_at=?, updated_at=? WHERE id=?").run(JSON.stringify(validOpt), finalTotal, at, at, cur.id);
    const sig = recordSignature(db, { versionId: cur.id, role: "client", name: who.name, document: who.document, email: who.email, method: METHOD_CLIENT, ip: input.ip, userAgent: input.userAgent, docHash: hash, proposalNumber: cur.pnumber, version: cur.version });
    ensureChargesForAcceptedVersion(db, cur.id);
    logEvent(db, cur.pid, cur.id, "accepted", { name: who.name, code: sig.code, selectedOptionals: validOpt });
    notifyOwner(db, cur.ws, {
      proposalId: cur.pid,
      type: "accepted",
      title: tm(d.lang).acceptedTitle(cur.pnumber, who.name),
      body: tm(d.lang).acceptedBody(d.title, cur.version, sig.code),
    });
    return { status: "aceita" as Status, acceptedAt: sig.signed_at, docHash: hash };
  });
}

export function declinePublic(db: Db, token: string, input: { reason?: string }): RespondResult {
  return tx(db, () => {
    const row = byToken(db, token);
    if (!row) throw notFound();
    expireDue(db, row.ws);
    const cur = byToken(db, token)!;
    if (cur.status === "recusada") return { status: "recusada" as Status };
    if (latestRow(db, cur.pid).version > cur.version) throw conflict("superseded");
    if (!canTransition(cur.status, "recusada")) throw conflict("not_open", `Esta proposta está ${cur.status}.`);
    const at = nowIso();
    const reason = (input.reason ?? "").trim().slice(0, 500);
    db.prepare("UPDATE versions SET status='recusada', decline_reason=?, responded_at=?, updated_at=? WHERE id=?").run(reason || null, at, at, cur.id);
    logEvent(db, cur.pid, cur.id, "declined", { reason });
    const d = JSON.parse(cur.data) as StoredData;
    const who = d.snapshot?.client.name || tm(d.lang).client;
    notifyOwner(db, cur.ws, {
      proposalId: cur.pid,
      type: "declined",
      title: tm(d.lang).declinedTitle(cur.pnumber, who),
      body: reason ? tm(d.lang).declinedReason(reason) : tm(d.lang).declinedBody(d.title, cur.version),
    });
    return { status: "recusada" as Status };
  });
}

export function commentPublic(db: Db, token: string, input: { author: string; body: string }): void {
  tx(db, () => {
    const author = input.author.trim();
    const body = input.body.trim();
    if (author.length < 2 || author.length > 120 || body.length < 1 || body.length > 2000) throw badRequest("comment_invalid");
    const row = byToken(db, token);
    if (!row) throw notFound();
    expireDue(db, row.ws);
    const cur = byToken(db, token)!;
    if (!isOpen(cur.status) || latestRow(db, cur.pid).version > cur.version) throw conflict("not_open");
    const n = (db.prepare("SELECT count(*) n FROM comments WHERE version_id=?").get(cur.id) as { n: number }).n;
    if (n >= 20) throw new AppError(429, "too_many_comments");
    db.prepare("INSERT INTO comments (version_id, author, body, created_at) VALUES (?,?,?,?)").run(cur.id, author, body, nowIso());
    logEvent(db, cur.pid, cur.id, "commented", { author });
    const d = JSON.parse(cur.data) as StoredData;
    notifyOwner(db, cur.ws, {
      proposalId: cur.pid,
      type: "commented",
      title: tm(d.lang).commentTitle(cur.pnumber),
      body: `${author}: ${body.slice(0, 180)}`,
    });
  });
}

/** Revoga o link: a versão deixa de abrir (404). O rascunho seguinte é independente. */
export function revokeLink(db: Db, ws: string, id: string): void {
  tx(db, () => {
    ownedProposal(db, ws, id);
    const v = latestRow(db, id);
    if (!v.token) throw conflict("no_link");
    db.prepare("UPDATE versions SET token=NULL WHERE id=?").run(v.id);
    logEvent(db, id, v.id, "link_revoked");
  });
}

export function getAcceptance(db: Db, versionId: string): { name: string; at: string; hash: string } | null {
  const a = listSignatures(db, versionId).find((x) => x.role === "client");
  return a ? { name: a.name, at: a.signedAt, hash: a.docHash } : null;
}

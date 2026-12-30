import type { Db } from "@/lib/db";
import { addDays, nowIso } from "@/lib/clock";
import { newId } from "@/lib/crypto";
import { formatDigitableLine, parseDigitableLine } from "@/lib/boleto";
import { getBoletoProvider, mapAsaasStatus, type ChargeStatus } from "@/lib/boleto-provider";
import { applySelectedOptionals, calculateData } from "@/lib/money";
import { defaultCurrency, type StoredData } from "@/lib/types";
import { tm } from "@/lib/i18n-mail";
import { AppError, badRequest, conflict, notFound } from "./errors";
import { notifyOwner } from "./notifications";
import { logEvent, ownedProposal } from "./proposals";

const langOf = (db: Db, versionId: string) =>
  (JSON.parse((db.prepare("SELECT data FROM versions WHERE id=?").get(versionId) as { data: string }).data) as StoredData).lang;

export type ChargeView = {
  id: string;
  proposalId: string;
  versionId: string;
  installmentNo: number;
  installmentTotal: number;
  amountCents: number;
  currency: string;
  dueDate: string;
  status: ChargeStatus;
  mode: "manual" | "provider";
  provider: string;
  providerId: string | null;
  digitableLine: string;
  digitableLineFormatted: string;
  bankCode: string;
  bankName: string;
  boletoUrl: string;
  hasPdf: boolean;
  pdfFilename: string;
  paidAt: string | null;
  lastCheckedAt: string | null;
};

type ChargeRow = {
  id: string;
  workspace_id: string;
  proposal_id: string;
  version_id: string;
  installment_no: number;
  installment_total: number;
  amount_cents: number;
  currency: string;
  due_date: string;
  status: ChargeStatus;
  mode: "manual" | "provider";
  provider: string;
  provider_id: string | null;
  digitable_line: string;
  bank_code: string;
  bank_name: string;
  boleto_url: string;
  pdf_filename: string;
  has_pdf: number;
  paid_at: string | null;
  last_checked_at: string | null;
};

const SELECT_COLS = `id, workspace_id, proposal_id, version_id, installment_no, installment_total, amount_cents, currency, due_date, status, mode, provider, provider_id, digitable_line, bank_code, bank_name, boleto_url, pdf_filename, (pdf IS NOT NULL) AS has_pdf, paid_at, last_checked_at`;

const toView = (r: ChargeRow): ChargeView => ({
  id: r.id,
  proposalId: r.proposal_id,
  versionId: r.version_id,
  installmentNo: r.installment_no,
  installmentTotal: r.installment_total,
  amountCents: r.amount_cents,
  currency: r.currency,
  dueDate: r.due_date,
  status: r.status,
  mode: r.mode,
  provider: r.provider,
  providerId: r.provider_id,
  digitableLine: r.digitable_line,
  digitableLineFormatted: r.digitable_line ? formatDigitableLine(r.digitable_line) : "",
  bankCode: r.bank_code,
  bankName: r.bank_name,
  boletoUrl: r.boleto_url,
  hasPdf: Boolean(r.has_pdf),
  pdfFilename: r.pdf_filename,
  paidAt: r.paid_at,
  lastCheckedAt: r.last_checked_at,
});

const todayYmd = () => nowIso().slice(0, 10);

/** Atualiza cobranças abertas cuja data de vencimento já passou para `vencido`. */
export function overdueSweep(db: Db, ws?: string): number {
  const today = todayYmd();
  const at = nowIso();
  const res = ws
    ? db.prepare("UPDATE charges SET status='vencido', updated_at=? WHERE workspace_id=? AND status='aberto' AND due_date < ?").run(at, ws, today)
    : db.prepare("UPDATE charges SET status='vencido', updated_at=? WHERE status='aberto' AND due_date < ?").run(at, today);
  return Number(res.changes);
}

/**
 * Cria as cobranças correspondentes às parcelas de uma versão aceita (idempotente).
 * Se houver primeira parcela diferenciada (`entryCents > 0`), ela vira a parcela 1; as demais vêm na sequência.
 */
export function ensureChargesForAcceptedVersion(db: Db, versionId: string): ChargeView[] {
  const existing = db.prepare(`SELECT ${SELECT_COLS} FROM charges WHERE version_id=? ORDER BY installment_no`).all(versionId) as ChargeRow[];
  if (existing.length > 0) return existing.map(toView);

  const row = db
    .prepare("SELECT v.id, v.proposal_id, v.data, v.selected_optionals, v.status, p.workspace_id FROM versions v JOIN proposals p ON p.id=v.proposal_id WHERE v.id=?")
    .get(versionId) as { id: string; proposal_id: string; data: string; selected_optionals?: string; status: string; workspace_id: string } | undefined;
  if (!row || row.status !== "aceita") return [];

  const rawData = JSON.parse(row.data) as StoredData;
  const sel = JSON.parse(row.selected_optionals || "[]") as number[];
  const data = applySelectedOptionals(rawData, Array.isArray(sel) ? sel : []);
  const calc = calculateData(data);
  const amounts: number[] = [];
  if (calc.entryCents > 0) amounts.push(calc.entryCents);
  for (const c of calc.installments) if (c > 0) amounts.push(c);
  if (amounts.length === 0 && calc.totalCents > 0) amounts.push(calc.totalCents);

  const currency = data.currency ?? defaultCurrency(data.lang);
  const at = nowIso();
  const total = amounts.length;

  amounts.forEach((amountCents, idx) => {
    const dueDate = addDays(at, 7 + idx * 30).slice(0, 10);
    db.prepare(
      `INSERT OR IGNORE INTO charges (id, workspace_id, proposal_id, version_id, installment_no, installment_total, amount_cents, currency, due_date, status, mode, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,'aberto','manual',?,?)`,
    ).run(newId(), row.workspace_id, row.proposal_id, row.id, idx + 1, total, amountCents, currency, dueDate, at, at);
  });

  const created = db.prepare(`SELECT ${SELECT_COLS} FROM charges WHERE version_id=? ORDER BY installment_no`).all(versionId) as ChargeRow[];
  return created.map(toView);
}

function ownedCharge(db: Db, ws: string, chargeId: string): ChargeRow {
  const r = db.prepare(`SELECT ${SELECT_COLS} FROM charges WHERE id=? AND workspace_id=?`).get(chargeId, ws) as ChargeRow | undefined;
  if (!r) throw notFound();
  return r;
}

export function listChargesForProposal(db: Db, ws: string, proposalId: string): ChargeView[] {
  ownedProposal(db, ws, proposalId);
  overdueSweep(db, ws);
  const rows = db
    .prepare(`SELECT ${SELECT_COLS} FROM charges WHERE workspace_id=? AND proposal_id=? ORDER BY installment_no`)
    .all(ws, proposalId) as ChargeRow[];
  return rows.map(toView);
}

export function listPublicCharges(db: Db, versionId: string): ChargeView[] {
  overdueSweep(db);
  const rows = db
    .prepare(`SELECT ${SELECT_COLS} FROM charges WHERE version_id=? ORDER BY installment_no`)
    .all(versionId) as ChargeRow[];
  return rows.map(toView);
}

/**
 * Modo MANUAL: cola linha digitável (47/48 dígitos, com validação dos dígitos verificadores)
 * e/ou ajusta vencimento. Extrai banco, vencimento e valor automaticamente.
 */
export function updateChargeManual(
  db: Db,
  ws: string,
  chargeId: string,
  input: { digitableLine?: string; dueDate?: string },
): { charge: ChargeView; parsedAmountCents: number | null; amountMismatch: boolean } {
  const cur = ownedCharge(db, ws, chargeId);
  if (cur.status === "cancelado") throw conflict("charge_canceled", "Cobrança cancelada não pode ser alterada.");

  let digitableLine = cur.digitable_line;
  let bankCode = cur.bank_code;
  let bankName = cur.bank_name;
  let dueDate = cur.due_date;
  let parsedAmountCents: number | null = null;
  let amountMismatch = false;

  if (input.digitableLine !== undefined) {
    const trimmed = input.digitableLine.trim();
    if (!trimmed) {
      digitableLine = "";
      bankCode = "";
      bankName = "";
    } else {
      const parsed = parseDigitableLine(trimmed);
      if (!parsed) throw badRequest("invalid_boleto_line", "Linha digitável inválida. Confira os 47 ou 48 dígitos do boleto.");
      digitableLine = parsed.digits;
      bankCode = parsed.bankCode;
      bankName = parsed.bankName;
      if (parsed.dueDate && !input.dueDate) dueDate = parsed.dueDate;
      parsedAmountCents = parsed.amountCents;
      if (parsed.amountCents !== null && parsed.amountCents !== cur.amount_cents) amountMismatch = true;
    }
  }

  if (input.dueDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) throw badRequest("invalid_due_date");
    dueDate = input.dueDate;
  }

  const nextStatus: ChargeStatus =
    cur.status === "pago" ? "pago" : dueDate < todayYmd() ? "vencido" : "aberto";

  db.prepare(
    "UPDATE charges SET digitable_line=?, bank_code=?, bank_name=?, due_date=?, status=?, updated_at=? WHERE id=?",
  ).run(digitableLine, bankCode, bankName, dueDate, nextStatus, nowIso(), cur.id);

  logEvent(db, cur.proposal_id, cur.version_id, "charge_updated", { installment: cur.installment_no, bank: bankName });
  return { charge: toView(ownedCharge(db, ws, chargeId)), parsedAmountCents, amountMismatch };
}

const MAX_PDF_BYTES = 5 * 1024 * 1024;

export function attachChargePdf(db: Db, ws: string, chargeId: string, input: { filename: string; bytes: Uint8Array }): ChargeView {
  const cur = ownedCharge(db, ws, chargeId);
  if (input.bytes.byteLength < 8 || input.bytes.byteLength > MAX_PDF_BYTES) {
    throw badRequest("invalid_pdf", "Envie um PDF de boleto com até 5 MB.");
  }
  const head = Buffer.from(input.bytes.subarray(0, 5)).toString("ascii");
  if (head !== "%PDF-") throw badRequest("invalid_pdf", "O arquivo precisa ser um PDF válido.");
  const safeName = (input.filename || `boleto-parcela-${cur.installment_no}.pdf`).replace(/[^\w.\- ]+/g, "_").slice(0, 120);

  db.prepare("UPDATE charges SET pdf=?, pdf_filename=?, updated_at=? WHERE id=?").run(input.bytes, safeName, nowIso(), cur.id);
  logEvent(db, cur.proposal_id, cur.version_id, "charge_pdf_attached", { installment: cur.installment_no });
  return toView(ownedCharge(db, ws, chargeId));
}

export function getChargePdf(db: Db, ws: string, chargeId: string): { bytes: Uint8Array; filename: string } {
  const r = db
    .prepare("SELECT pdf, pdf_filename FROM charges WHERE id=? AND workspace_id=?")
    .get(chargeId, ws) as { pdf: Uint8Array | null; pdf_filename: string } | undefined;
  if (!r || !r.pdf) throw notFound();
  return { bytes: new Uint8Array(r.pdf), filename: r.pdf_filename || "boleto.pdf" };
}

export function getPublicChargePdf(db: Db, token: string, chargeId: string): { bytes: Uint8Array; filename: string } {
  const r = db
    .prepare("SELECT c.pdf, c.pdf_filename FROM charges c JOIN versions v ON v.id=c.version_id WHERE c.id=? AND v.token=?")
    .get(chargeId, token) as { pdf: Uint8Array | null; pdf_filename: string } | undefined;
  if (!r || !r.pdf) throw notFound();
  return { bytes: new Uint8Array(r.pdf), filename: r.pdf_filename || "boleto.pdf" };
}

/** Marca uma cobrança como paga (com data), cancelada ou reaberta. */
export function markChargeStatus(
  db: Db,
  ws: string,
  chargeId: string,
  input: { status: ChargeStatus; paidAt?: string },
): ChargeView {
  const cur = ownedCharge(db, ws, chargeId);
  const at = nowIso();
  const paidAt =
    input.status === "pago"
      ? (input.paidAt && /^\d{4}-\d{2}-\d{2}/.test(input.paidAt) ? input.paidAt.slice(0, 10) : todayYmd())
      : null;
  const finalStatus: ChargeStatus =
    input.status === "aberto" && cur.due_date < todayYmd() ? "vencido" : input.status;

  db.prepare("UPDATE charges SET status=?, paid_at=?, updated_at=? WHERE id=?").run(finalStatus, paidAt, at, cur.id);
  logEvent(db, cur.proposal_id, cur.version_id, finalStatus === "pago" ? "charge_paid" : "charge_status", {
    installment: cur.installment_no,
    status: finalStatus,
    paidAt,
  });
  return toView(ownedCharge(db, ws, chargeId));
}

/** Modo AUTOMÁTICO: emite boleto na parcela usando o BoletoProvider configurado (ex.: Asaas). */
export async function issueProviderBoleto(db: Db, ws: string, chargeId: string): Promise<ChargeView> {
  const provider = getBoletoProvider();
  if (!provider) throw new AppError(503, "provider_not_configured", "Nenhum provedor de boleto configurado neste servidor.");
  const cur = ownedCharge(db, ws, chargeId);
  if (cur.status === "pago" || cur.status === "cancelado") throw conflict("charge_closed", "Esta parcela já foi encerrada.");

  const info = db
    .prepare("SELECT p.number, v.data FROM proposals p JOIN versions v ON v.id=? WHERE p.id=?")
    .get(cur.version_id, cur.proposal_id) as { number: number; data: string };
  const data = JSON.parse(info.data) as StoredData;
  const client = data.snapshot?.client;
  if (!client?.name || !client?.email) throw badRequest("client_required");

  const res = await provider.createBoleto({
    externalReference: cur.id,
    amountCents: cur.amount_cents,
    dueDate: cur.due_date,
    description: tm(data.lang).chargeDescription(info.number, cur.installment_no, cur.installment_total),
    customer: { name: client.name, email: client.email, document: client.document ?? "" },
  });

  const parsed = res.digitableLine ? parseDigitableLine(res.digitableLine) : null;
  const at = nowIso();
  db.prepare(
    `UPDATE charges SET mode='provider', provider=?, provider_id=?, digitable_line=?, bank_code=?, bank_name=?, boleto_url=?, status=?, due_date=?, last_checked_at=?, updated_at=? WHERE id=?`,
  ).run(
    res.provider,
    res.externalId,
    parsed?.digits ?? res.digitableLine.replace(/\D/g, ""),
    parsed?.bankCode ?? (res.provider === "asaas" ? "461" : ""),
    parsed?.bankName ?? (res.provider === "asaas" ? "Asaas" : res.provider),
    res.boletoUrl,
    res.status,
    res.dueDate,
    at,
    at,
    cur.id,
  );
  logEvent(db, cur.proposal_id, cur.version_id, "charge_issued", { installment: cur.installment_no, provider: res.provider });
  return toView(ownedCharge(db, ws, chargeId));
}

/** Botão "Conferir agora": consulta o status da cobrança no provedor. */
export async function checkProviderBoleto(db: Db, ws: string, chargeId: string): Promise<ChargeView> {
  const provider = getBoletoProvider();
  if (!provider) throw new AppError(503, "provider_not_configured", "Nenhum provedor de boleto configurado neste servidor.");
  const cur = ownedCharge(db, ws, chargeId);
  if (!cur.provider_id) throw conflict("no_provider_charge", "Esta parcela está em modo manual e não tem vínculo com provedor.");

  const res = await provider.checkBoleto(cur.provider_id);
  const at = nowIso();
  db.prepare(
    "UPDATE charges SET status=?, paid_at=COALESCE(?, paid_at), boleto_url=CASE WHEN ?!='' THEN ? ELSE boleto_url END, last_checked_at=?, updated_at=? WHERE id=?",
  ).run(res.status, res.paidAt, res.boletoUrl ?? "", res.boletoUrl ?? "", at, at, cur.id);

  if (cur.status !== res.status && res.status === "pago") {
    logEvent(db, cur.proposal_id, cur.version_id, "charge_paid", { installment: cur.installment_no, via: provider.name });
    notifyOwner(db, ws, {
      proposalId: cur.proposal_id,
      type: "charge_paid",
      title: tm(langOf(db, cur.version_id)).paidTitle(cur.installment_no, cur.installment_total),
      body: tm(langOf(db, cur.version_id)).paidVia(provider.name),
    });
  }
  return toView(ownedCharge(db, ws, chargeId));
}

/** Processa webhook do Asaas de forma idempotente e segura contra replay. */
export function processAsaasWebhook(
  db: Db,
  payload: { id?: string; event?: string; payment?: { id?: string; externalReference?: string; status?: string; paymentDate?: string; confirmedDate?: string } },
): { handled: boolean; duplicate?: boolean; status?: ChargeStatus } {
  const eventId = (payload.id ?? "").trim();
  const eventType = (payload.event ?? "").trim().toUpperCase();
  const payment = payload.payment;
  if (!eventType || !payment?.id) return { handled: false };

  if (eventId) {
    const dup = db.prepare("SELECT 1 FROM webhook_events WHERE id=?").get(eventId);
    if (dup) return { handled: true, duplicate: true };
  }

  const row = (db
    .prepare(`SELECT ${SELECT_COLS} FROM charges WHERE provider_id=? OR id=? LIMIT 1`)
    .get(payment.id, payment.externalReference ?? "") as ChargeRow | undefined);

  if (eventId) {
    db.prepare("INSERT OR IGNORE INTO webhook_events (id, provider, event_type, received_at) VALUES (?,?,?,?)").run(
      eventId,
      "asaas",
      eventType,
      nowIso(),
    );
  }
  if (!row) return { handled: false };

  let nextStatus: ChargeStatus | null = null;
  if (eventType === "PAYMENT_RECEIVED" || eventType === "PAYMENT_CONFIRMED") nextStatus = "pago";
  else if (eventType === "PAYMENT_OVERDUE") nextStatus = "vencido";
  else if (eventType === "PAYMENT_DELETED" || eventType === "PAYMENT_REFUNDED") nextStatus = "cancelado";
  else if (payment.status) nextStatus = mapAsaasStatus(payment.status);

  if (!nextStatus) return { handled: true };

  // Não rebaixa cobrança já paga para vencida em caso de entrega fora de ordem
  if (row.status === "pago" && nextStatus === "vencido") return { handled: true, status: "pago" };

  const at = nowIso();
  const paidAt = nextStatus === "pago" ? (payment.paymentDate ?? payment.confirmedDate ?? todayYmd()).slice(0, 10) : row.paid_at;
  db.prepare("UPDATE charges SET status=?, paid_at=?, last_checked_at=?, updated_at=? WHERE id=?").run(
    nextStatus,
    paidAt,
    at,
    at,
    row.id,
  );

  if (row.status !== nextStatus) {
    logEvent(db, row.proposal_id, row.version_id, nextStatus === "pago" ? "charge_paid" : "charge_status", {
      installment: row.installment_no,
      status: nextStatus,
      via: "asaas",
    });
    if (nextStatus === "pago" || nextStatus === "vencido") {
      const m = tm(langOf(db, row.version_id));
      notifyOwner(db, row.workspace_id, {
        proposalId: row.proposal_id,
        type: nextStatus === "pago" ? "charge_paid" : "charge_overdue",
        title: nextStatus === "pago" ? m.paidTitle(row.installment_no, row.installment_total) : m.overdueTitle(row.installment_no, row.installment_total),
        body: nextStatus === "pago" ? m.paidVia("Asaas") : m.dueOn(row.due_date),
      });
    }
  }
  return { handled: true, status: nextStatus };
}

export type ChargeAlert = {
  chargeId: string;
  proposalId: string;
  proposalNumber: number;
  client: string;
  installmentNo: number;
  installmentTotal: number;
  amountCents: number;
  currency: string;
  kind: "due_tomorrow" | "due_today" | "overdue" | "paid_recently";
  days: number;
};

/** Alertas de cobrança para a tela Hoje ("vence amanhã", "vence hoje", "vencido", "pago ontem/hoje"). */
export function chargeAlerts(db: Db, ws: string): ChargeAlert[] {
  overdueSweep(db, ws);
  const today = todayYmd();
  const tomorrow = addDays(nowIso(), 1).slice(0, 10);
  const yesterday = addDays(nowIso(), -1).slice(0, 10);

  const rows = db
    .prepare(
      `SELECT c.id, c.proposal_id, p.number, COALESCE(cl.name, '') AS client, c.installment_no, c.installment_total, c.amount_cents, c.currency, c.due_date, c.status, c.paid_at
       FROM charges c
       JOIN proposals p ON p.id=c.proposal_id
       LEFT JOIN clients cl ON cl.id=p.client_id
       WHERE c.workspace_id=? AND c.status IN ('aberto','vencido','pago')
       ORDER BY c.due_date ASC`,
    )
    .all(ws) as {
      id: string; proposal_id: string; number: number; client: string; installment_no: number; installment_total: number;
      amount_cents: number; currency: string; due_date: string; status: ChargeStatus; paid_at: string | null;
    }[];

  const out: ChargeAlert[] = [];
  const dayMs = 86_400_000;
  const todayMs = Date.parse(`${today}T00:00:00Z`);

  for (const r of rows) {
    const base = {
      chargeId: r.id,
      proposalId: r.proposal_id,
      proposalNumber: r.number,
      client: r.client,
      installmentNo: r.installment_no,
      installmentTotal: r.installment_total,
      amountCents: r.amount_cents,
      currency: r.currency,
    };
    if (r.status === "vencido") {
      const days = Math.max(1, Math.round((todayMs - Date.parse(`${r.due_date}T00:00:00Z`)) / dayMs));
      out.push({ ...base, kind: "overdue", days });
    } else if (r.status === "aberto" && r.due_date === today) {
      out.push({ ...base, kind: "due_today", days: 0 });
    } else if (r.status === "aberto" && r.due_date === tomorrow) {
      out.push({ ...base, kind: "due_tomorrow", days: 1 });
    } else if (r.status === "pago" && r.paid_at && (r.paid_at === today || r.paid_at === yesterday)) {
      out.push({ ...base, kind: "paid_recently", days: r.paid_at === today ? 0 : 1 });
    }
  }
  return out;
}

export type ChargeSummary = { paidCents: number; openCents: number; overdueCents: number; paidCount: number; openCount: number; overdueCount: number };

/** Resumo financeiro de cobranças para a tela Resultados (filtrado por moeda). */
export function chargeSummary(db: Db, ws: string, currency = "BRL"): ChargeSummary {
  overdueSweep(db, ws);
  const rows = db
    .prepare("SELECT status, amount_cents FROM charges WHERE workspace_id=? AND currency=?")
    .all(ws, currency) as { status: ChargeStatus; amount_cents: number }[];
  const s: ChargeSummary = { paidCents: 0, openCents: 0, overdueCents: 0, paidCount: 0, openCount: 0, overdueCount: 0 };
  for (const r of rows) {
    if (r.status === "pago") { s.paidCents += r.amount_cents; s.paidCount++; }
    else if (r.status === "aberto") { s.openCents += r.amount_cents; s.openCount++; }
    else if (r.status === "vencido") { s.overdueCents += r.amount_cents; s.overdueCount++; }
  }
  return s;
}

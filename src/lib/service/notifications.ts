import type { Db } from "@/lib/db";
import { nowIso } from "@/lib/clock";
import { newId } from "@/lib/crypto";
import { assertCanDeliver, sendMail, smtpConfigured } from "@/lib/mail";
import { dateFmt } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { isOpen } from "@/lib/status";
import { defaultCurrency, type StoredData } from "@/lib/types";
import { badRequest, conflict } from "./errors";
import { getProposal, latestRow, logEvent, ownedProposal } from "./proposals";

export type NotificationItem = {
  id: string;
  proposalId: string | null;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

/** Resolve o e-mail do dono do workspace para receber alertas (issuer_email ou e-mail da conta). */
function ownerEmail(db: Db, ws: string): string {
  const w = db.prepare("SELECT issuer_email FROM workspaces WHERE id=?").get(ws) as { issuer_email: string } | undefined;
  if (w?.issuer_email?.trim()) return w.issuer_email.trim();
  const u = db.prepare("SELECT email FROM users WHERE workspace_id=? ORDER BY created_at LIMIT 1").get(ws) as { email: string } | undefined;
  return u?.email?.trim() ?? "";
}

/**
 * Grava uma notificação no painel do dono e envia alerta por e-mail quando o transporte está ativo
 * (SMTP configurado, ambiente dev/test ou BRIO_MAIL_LOG=1). Falhas de rede nunca bloqueiam a ação do cliente.
 */
export function notifyOwner(
  db: Db,
  ws: string,
  input: { proposalId?: string | null; type: string; title: string; body?: string; emailSubject?: string; emailText?: string },
): NotificationItem {
  const id = newId();
  const at = nowIso();
  const body = (input.body ?? "").slice(0, 500);
  db.prepare(
    "INSERT INTO notifications (id, workspace_id, proposal_id, type, title, body, read_at, created_at) VALUES (?,?,?,?,?,?,NULL,?)",
  ).run(id, ws, input.proposalId ?? null, input.type, input.title.slice(0, 200), body, at);

  const to = ownerEmail(db, ws);
  const canMail = smtpConfigured() || process.env.NODE_ENV !== "production" || process.env.BRIO_MAIL_LOG === "1";
  if (to && canMail) {
    void sendMail({
      to,
      subject: input.emailSubject ?? `Edrin · ${input.title}`,
      text: input.emailText ?? `${input.title}${body ? `\n\n${body}` : ""}\n`,
    }).catch(() => {});
  }

  return { id, proposalId: input.proposalId ?? null, type: input.type, title: input.title, body, readAt: null, createdAt: at };
}

export function listNotifications(db: Db, ws: string, limit = 25): NotificationItem[] {
  const rows = db
    .prepare(
      "SELECT id, proposal_id, type, title, body, read_at, created_at FROM notifications WHERE workspace_id=? ORDER BY created_at DESC, rowid DESC LIMIT ?",
    )
    .all(ws, Math.min(Math.max(limit, 1), 100)) as {
      id: string; proposal_id: string | null; type: string; title: string; body: string; read_at: string | null; created_at: string;
    }[];
  return rows.map((r) => ({
    id: r.id, proposalId: r.proposal_id, type: r.type, title: r.title, body: r.body, readAt: r.read_at, createdAt: r.created_at,
  }));
}

export function unreadNotificationsCount(db: Db, ws: string): number {
  const r = db.prepare("SELECT count(*) n FROM notifications WHERE workspace_id=? AND read_at IS NULL").get(ws) as { n: number };
  return r.n;
}

export function markNotificationsRead(db: Db, ws: string, id?: string): number {
  const at = nowIso();
  if (id) {
    const res = db.prepare("UPDATE notifications SET read_at=? WHERE workspace_id=? AND id=? AND read_at IS NULL").run(at, ws, id);
    return Number(res.changes);
  }
  const res = db.prepare("UPDATE notifications SET read_at=? WHERE workspace_id=? AND read_at IS NULL").run(at, ws);
  return Number(res.changes);
}

/**
 * Envia o link da proposta ou um lembrete diretamente por e-mail ao cliente cadastrado.
 * Usa o driver SMTP configurado (ou log em dev/teste).
 */
export async function sendProposalByEmail(
  db: Db,
  ws: string,
  proposalId: string,
  input: { base: string; kind: "proposal" | "reminder"; message?: string },
): Promise<{ to: string; kind: "proposal" | "reminder" }> {
  ownedProposal(db, ws, proposalId);
  const p = getProposal(db, ws, proposalId);
  const v = latestRow(db, proposalId);
  if (!isOpen(v.status) || !v.token) throw conflict("not_open", "Só propostas enviadas ou vistas podem ser enviadas por e-mail.");
  const data = JSON.parse(v.data) as StoredData;
  const clientEmail = (data.snapshot?.client.email || p.client?.email || "").trim();
  const clientName = (data.snapshot?.client.name || p.client?.name || "").trim();
  const issuerName = (data.snapshot?.issuer.name || "").trim() || "Edrin";
  if (!clientEmail) throw badRequest("client_email_required");

  assertCanDeliver();

  const lang = data.lang;
  const currency = data.currency ?? defaultCurrency(lang);
  const total = formatMoney(v.total_cents, lang, currency);
  const link = `${input.base.replace(/\/$/, "")}/p/${v.token}`;
  const valid = v.expires_at ? dateFmt(lang, v.expires_at) : "";
  const custom = (input.message ?? "").trim().slice(0, 2000);

  const subject =
    input.kind === "reminder"
      ? lang === "en"
        ? `Reminder: proposal #${p.number} — ${data.title}`
        : `Lembrete: proposta #${p.number} — ${data.title}`
      : lang === "en"
        ? `Proposal #${p.number} — ${data.title}`
        : `Proposta #${p.number} — ${data.title}`;

  const defaultBody =
    lang === "en"
      ? [
          `Hi${clientName ? ` ${clientName}` : ""},`,
          input.kind === "reminder"
            ? `Just checking in about proposal #${p.number} (${data.title}, ${total}).`
            : `Here is proposal #${p.number} (${data.title}, ${total}) from ${issuerName}.`,
          valid ? `Valid until: ${valid}.` : "",
          `Open proposal: ${link}`,
        ].filter(Boolean).join("\n\n")
      : [
          `Olá${clientName ? `, ${clientName}` : ""}!`,
          input.kind === "reminder"
            ? `Passando para lembrar da proposta #${p.number} (${data.title}, ${total}).`
            : `Segue a proposta #${p.number} (${data.title}, ${total}) enviada por ${issuerName}.`,
          valid ? `Validade: até ${valid}.` : "",
          `Abrir proposta: ${link}`,
        ].filter(Boolean).join("\n\n");

  const text = custom ? (custom.includes(link) ? custom : `${custom}\n\n${link}`) : defaultBody;

  await sendMail({ to: clientEmail, subject, text });
  logEvent(db, proposalId, v.id, input.kind === "reminder" ? "reminded_email" : "emailed", { to: clientEmail });
  return { to: clientEmail, kind: input.kind };
}

/**
 * Job de lembrete automático: para workspaces com `auto_remind_days > 0`,
 * envia 1 lembrete gentil por e-mail para propostas `vista` há >= N dias sem resposta
 * e marca `auto_reminded_at` para nunca repetir. Só envia quando SMTP está configurado ou em teste.
 */
export async function runAutoReminders(db: Db, base: string): Promise<number> {
  if (!smtpConfigured() && process.env.NODE_ENV !== "test") return 0;
  const rows = db
    .prepare(
      `SELECT v.id AS vid, v.proposal_id AS pid, p.workspace_id AS ws, v.viewed_at, w.auto_remind_days
       FROM versions v
       JOIN proposals p ON p.id=v.proposal_id
       JOIN workspaces w ON w.id=p.workspace_id
       WHERE w.auto_remind_days > 0
         AND v.status='vista'
         AND v.viewed_at IS NOT NULL
         AND v.auto_reminded_at IS NULL
         AND v.token IS NOT NULL
         AND v.version=(SELECT max(version) FROM versions WHERE proposal_id=p.id)`,
    )
    .all() as { vid: string; pid: string; ws: string; viewed_at: string; auto_remind_days: number }[];

  const nowMs = Date.parse(nowIso());
  let sent = 0;
  for (const r of rows) {
    const days = (nowMs - Date.parse(r.viewed_at)) / 86_400_000;
    if (days < r.auto_remind_days) continue;
    try {
      await sendProposalByEmail(db, r.ws, r.pid, { base, kind: "reminder" });
      db.prepare("UPDATE versions SET auto_reminded_at=? WHERE id=?").run(nowIso(), r.vid);
      logEvent(db, r.pid, r.vid, "auto_reminded", { afterDays: r.auto_remind_days });
      sent++;
    } catch {
      // ignora proposta sem e-mail ou falha pontual de SMTP
    }
  }
  return sent;
}

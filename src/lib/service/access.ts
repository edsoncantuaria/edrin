import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { Db } from "@/lib/db";
import { nowIso } from "@/lib/clock";
import { newId, newToken, secret, sha256 } from "@/lib/crypto";
import { tm } from "@/lib/i18n-mail";
import { assertCanDeliver, sendMail } from "@/lib/mail";
import { hit, limits } from "@/lib/ratelimit";
import type { StoredData } from "@/lib/types";
import { AppError, badRequest, notFound } from "./errors";

/** Prazo do código de acesso, do cookie de acesso e da janela de envio. */
export const CODE_TTL_MS = 10 * 60_000;
export const ACCESS_TTL_MS = 2 * 60 * 60_000;
const SEND_WINDOW_MS = 15 * 60_000;
const SENDS_PER_LINK = 3;
const MAX_ATTEMPTS = 5;

const hmac = (s: string): string => createHmac("sha256", secret()).update(s).digest("base64url");
const same = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Token novo com assinatura anexada: `aleatório.hmac`. */
export function signedToken(): string {
  const raw = newToken();
  return `${raw}.${hmac(`link:${raw}`).slice(0, 22)}`;
}

/** Links antigos (só a parte aleatória) continuam válidos; os assinados precisam conferir. */
export function tokenSignatureOk(token: string): boolean {
  const dot = token.indexOf(".");
  return dot < 0 || same(token.slice(dot + 1), hmac(`link:${token.slice(0, dot)}`).slice(0, 22));
}

export type Gate = {
  versionId: string;
  workspaceId: string;
  lang: StoredData["lang"];
  issuer: string;
  legalName: string;
  expiresAt: string | null;
  email: string;
  /** Motivo pelo qual nenhum conteúdo pode mais sair; aceita continua aberta. */
  closed: "expired" | "declined" | "superseded" | null;
};

/** Estado do link sem carregar o conteúdo da proposta para quem chama. */
export function publicGate(db: Db, token: string): Gate | null {
  if (!token || !tokenSignatureOk(token)) return null;
  const v = db
    .prepare("SELECT v.id, v.status, v.data, v.version, v.expires_at, v.proposal_id, p.workspace_id FROM versions v JOIN proposals p ON p.id=v.proposal_id WHERE v.token=? AND v.status!='rascunho'")
    .get(token) as { id: string; status: string; data: string; version: number; expires_at: string | null; proposal_id: string; workspace_id: string } | undefined;
  if (!v) return null;
  const data = JSON.parse(v.data) as StoredData;
  const latest = (db.prepare("SELECT max(version) AS n FROM versions WHERE proposal_id=?").get(v.proposal_id) as { n: number }).n;
  const lapsed = v.status === "expirada" || (["enviada", "vista"].includes(v.status) && !!v.expires_at && v.expires_at <= nowIso());
  const closed = v.status === "aceita" ? null : latest > v.version ? "superseded" : v.status === "recusada" ? "declined" : lapsed ? "expired" : null;
  return {
    versionId: v.id, workspaceId: v.workspace_id, lang: data.lang, expiresAt: v.expires_at, closed,
    issuer: data.snapshot?.issuer.name ?? "", legalName: data.snapshot?.issuer.legalName ?? "",
    email: data.snapshot?.client.email ?? "",
  };
}

export const accessCookieName = (token: string): string => `edrin_p_${sha256(token).slice(0, 16)}`;

/** Valor do cookie: validade + HMAC preso à versão e ao token. */
export function accessValue(versionId: string, token: string, now = Date.now()): string {
  const exp = now + ACCESS_TTL_MS;
  return `${exp}.${hmac(`access:${versionId}:${token}:${exp}`)}`;
}

export function accessValueOk(value: string | undefined, versionId: string, token: string, now = Date.now()): boolean {
  const [exp, mac] = (value ?? "").split(".");
  if (!exp || !mac || !(Number(exp) > now)) return false;
  return same(mac, hmac(`access:${versionId}:${token}:${exp}`));
}

export const maskAddress = (email: string): string => {
  const [user = "", domain = ""] = email.split("@");
  return `${user.slice(0, 2)}${"•".repeat(Math.max(1, user.length - 2))}@${domain}`;
};

const codeHash = (versionId: string, code: string): string => hmac(`code:${versionId}:${code}`);

/** Envia o código de acesso ao e-mail do cliente gravado na versão enviada; o anterior deixa de valer. */
export async function requestAccessCode(db: Db, token: string, ip: string): Promise<{ emailMasked: string }> {
  const gate = publicGate(db, token);
  if (!gate || gate.closed) throw notFound();
  if (!gate.email) throw badRequest("access_email_missing");
  assertCanDeliver();
  const since = new Date(Date.parse(nowIso()) - SEND_WINDOW_MS).toISOString();
  const recent = (db.prepare("SELECT count(*) AS n FROM access_codes WHERE version_id=? AND created_at>?").get(gate.versionId, since) as { n: number }).n;
  if (recent >= SENDS_PER_LINK || !hit(`access-send:${ip}`, limits.accessPerIp(), SEND_WINDOW_MS)) throw new AppError(429, "too_many_codes");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const at = nowIso();
  db.prepare("UPDATE access_codes SET consumed=1 WHERE version_id=?").run(gate.versionId);
  db.prepare("INSERT INTO access_codes (id, version_id, code_hash, expires_at, created_at) VALUES (?,?,?,?,?)")
    .run(newId(), gate.versionId, codeHash(gate.versionId, code), new Date(Date.parse(at) + CODE_TTL_MS).toISOString(), at);
  const m = tm(gate.lang);
  await sendMail({ to: gate.email, subject: m.accessSubject, text: m.accessText(code, gate.issuer) });
  return { emailMasked: maskAddress(gate.email) };
}

/** Confere o código (uso único, até cinco tentativas) e devolve o valor do cookie de acesso. */
export function confirmAccessCode(db: Db, token: string, code: string): string {
  const gate = publicGate(db, token);
  if (!gate || gate.closed) throw notFound();
  const row = db
    .prepare("SELECT id, code_hash, expires_at, attempts FROM access_codes WHERE version_id=? AND consumed=0 ORDER BY created_at DESC LIMIT 1")
    .get(gate.versionId) as { id: string; code_hash: string; expires_at: string; attempts: number } | undefined;
  if (!row || row.expires_at <= nowIso()) throw badRequest("code_expired");
  if (row.attempts >= MAX_ATTEMPTS) throw new AppError(429, "too_many_attempts");
  db.prepare("UPDATE access_codes SET attempts=attempts+1 WHERE id=?").run(row.id);
  if (!same(row.code_hash, codeHash(gate.versionId, code.trim()))) throw badRequest("code_invalid");
  db.prepare("UPDATE access_codes SET consumed=1 WHERE id=?").run(row.id);
  return accessValue(gate.versionId, token);
}

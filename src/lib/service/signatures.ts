import { createHmac, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, randomInt, sign, verify } from "node:crypto";
import type { Db } from "@/lib/db";
import { digits, isTaxId, maskEmail, maskTaxId } from "@/lib/br";
import { addDays, nowIso } from "@/lib/clock";
import { canonical, newId, secret, sha256 } from "@/lib/crypto";
import { assertCanDeliver, sendMail } from "@/lib/mail";
import { badRequest, conflict, AppError } from "./errors";
import { tm } from "@/lib/i18n-mail";
import type { Locale } from "@/lib/types";

export type Role = "issuer" | "client";
export const METHOD_ISSUER = "conta_e_senha";
export const METHOD_ISSUER_TOTP = "conta_senha_e_autenticador";
export const METHOD_CLIENT = "codigo_por_email";

const B32 = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** Código de verificação, 12 caracteres (60 bits), no formato XXXX-XXXX-XXXX. */
export function newProofCode(): string {
  const b = randomBytes(12);
  const c = Array.from(b, (x) => B32[x % B32.length]).join("");
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}`;
}
export const normalizeCode = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(.{4})(.{4})(.{4})/, "$1-$2-$3");

// ---- Chaves do selo (Ed25519) ----
function keys(db: Db): { publicPem: string; privatePem: string } {
  const row = db.prepare("SELECT public_pem, private_pem FROM signing_keys WHERE id=1").get() as { public_pem: string; private_pem: string } | undefined;
  if (row) return { publicPem: row.public_pem, privatePem: row.private_pem };
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicPem = publicKey.export({ type: "spki", format: "pem" }) as string;
  const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }) as string;
  db.prepare("INSERT OR IGNORE INTO signing_keys (id, public_pem, private_pem, created_at) VALUES (1,?,?,?)").run(publicPem, privatePem, nowIso());
  const again = db.prepare("SELECT public_pem, private_pem FROM signing_keys WHERE id=1").get() as { public_pem: string; private_pem: string };
  return { publicPem: again.public_pem, privatePem: again.private_pem };
}
export const publicKeyPem = (db: Db): string => keys(db).publicPem;

export type SealPayload = {
  v: 1; code: string; role: Role; name: string; document: string; email: string; method: string;
  signedAt: string; ip: string; userAgent: string; docHash: string; proposalNumber: number; version: number;
};
const seal = (db: Db, p: SealPayload): string => sign(null, Buffer.from(canonical(p)), createPrivateKey(keys(db).privatePem)).toString("base64");
const sealOk = (db: Db, p: SealPayload, sig: string): boolean => {
  try {
    return verify(null, Buffer.from(canonical(p)), createPublicKey(keys(db).publicPem), Buffer.from(sig, "base64"));
  } catch {
    return false;
  }
};

type SigRow = { id: string; version_id: string; role: Role; code: string; name: string; document: string; email: string; method: string; signed_at: string; ip: string; user_agent: string; doc_hash: string; seal: string };

/** Grava a assinatura e o selo. Chamada dentro da transação de quem assina. */
export function recordSignature(db: Db, a: { versionId: string; role: Role; name: string; document: string; email: string; method: string; ip: string; userAgent: string; docHash: string; proposalNumber: number; version: number }): SigRow {
  const code = newProofCode();
  const signedAt = nowIso();
  const payload: SealPayload = { v: 1, code, role: a.role, name: a.name, document: digits(a.document), email: a.email, method: a.method, signedAt, ip: a.ip, userAgent: a.userAgent.slice(0, 300), docHash: a.docHash, proposalNumber: a.proposalNumber, version: a.version };
  const id = newId();
  db.prepare("INSERT INTO signatures (id, version_id, role, code, name, document, email, method, signed_at, ip, user_agent, doc_hash, seal) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
    id, a.versionId, a.role, code, a.name, payload.document, a.email, a.method, signedAt, a.ip, payload.userAgent, a.docHash, seal(db, payload),
  );
  return db.prepare("SELECT * FROM signatures WHERE id=?").get(id) as SigRow;
}

export type SignatureView = { role: Role; code: string; name: string; document: string; documentMasked: string; email: string; method: string; signedAt: string; ip: string; docHash: string };
const toView = (r: SigRow): SignatureView => ({ role: r.role, code: r.code, name: r.name, document: r.document, documentMasked: maskTaxId(r.document), email: maskEmail(r.email), method: r.method, signedAt: r.signed_at, ip: r.ip, docHash: r.doc_hash });

export const listSignatures = (db: Db, versionId: string): SignatureView[] =>
  (db.prepare("SELECT * FROM signatures WHERE version_id=? ORDER BY signed_at").all(versionId) as SigRow[]).map(toView);

// ---- Assinatura do cliente: código de 6 dígitos por e-mail ----
const codeHash = (challengeId: string, code: string): string => createHmac("sha256", secret()).update(`${challengeId}:${code}`).digest("hex");

export type VersionForSigning = { id: string; lang: Locale; status: string; doc_hash: string | null; pnumber: number; version: number; client: { name: string; email: string } };

export async function requestClientCode(db: Db, v: VersionForSigning, input: { name: string; document: string }): Promise<{ challengeId: string; emailMasked: string }> {
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 5 || name.length > 120 || !name.includes(" ")) throw badRequest("name_invalid");
  if (!isTaxId(input.document)) throw badRequest("document_invalid");
  if (!v.client.email) throw conflict("client_email_missing");
  assertCanDeliver();
  const recent = (db.prepare("SELECT count(*) n FROM signature_challenges WHERE version_id=? AND created_at > ?").get(v.id, addDays(nowIso(), -1 / 24)) as { n: number }).n;
  if (recent >= 5) throw new AppError(429, "too_many_codes");
  const id = newId();
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const at = nowIso();
  db.prepare("INSERT INTO signature_challenges (id, version_id, name, document, email, code_hash, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)").run(
    id, v.id, name, digits(input.document), v.client.email, codeHash(id, code), new Date(Date.parse(at) + 10 * 60_000).toISOString(), at,
  );
  await sendMail({
    to: v.client.email,
    subject: tm(v.lang).signSubject(v.pnumber),
    text: tm(v.lang).signText(code, name, maskTaxId(input.document)),
  });
  return { challengeId: id, emailMasked: maskEmail(v.client.email) };
}

/** Confere o código. Devolve o desafio consumido; lança erro específico se inválido. */
export function consumeChallenge(db: Db, versionId: string, challengeId: string, code: string): { name: string; document: string; email: string } {
  const c = db.prepare("SELECT * FROM signature_challenges WHERE id=? AND version_id=?").get(challengeId, versionId) as
    | { id: string; name: string; document: string; email: string; code_hash: string; expires_at: string; attempts: number; consumed: number }
    | undefined;
  if (!c || c.consumed) throw badRequest("code_invalid");
  if (c.expires_at < nowIso()) throw badRequest("code_expired");
  if (c.attempts >= 5) throw new AppError(429, "too_many_attempts");
  if (codeHash(c.id, code.trim()) !== c.code_hash) {
    db.prepare("UPDATE signature_challenges SET attempts=attempts+1 WHERE id=?").run(c.id);
    throw badRequest("code_invalid");
  }
  db.prepare("UPDATE signature_challenges SET consumed=1 WHERE id=?").run(c.id);
  return { name: c.name, document: c.document, email: c.email };
}

// ---- Verificação pública ----
export type Verification =
  | { found: false }
  | {
      found: true; proposalNumber: number; version: number; title: string; issuerName: string; clientName: string;
      hashMatches: boolean; docHash: string; signatures: (SignatureView & { sealValid: boolean })[]; complete: boolean; publicKeyPem: string;
    };

export function verifyByCode(db: Db, rawCode: string): Verification {
  const code = normalizeCode(rawCode);
  const s = db.prepare("SELECT * FROM signatures WHERE code=?").get(code) as SigRow | undefined;
  if (!s) return { found: false };
  const v = db.prepare("SELECT v.id, v.version, v.data, v.doc_hash, p.number FROM versions v JOIN proposals p ON p.id=v.proposal_id WHERE v.id=?").get(s.version_id) as { id: string; version: number; data: string; doc_hash: string; number: number };
  const data = JSON.parse(v.data);
  const recomputed = sha256(canonical({ number: v.number, version: v.version, data }));
  const rows = db.prepare("SELECT * FROM signatures WHERE version_id=? ORDER BY signed_at").all(v.id) as SigRow[];
  const signatures = rows.map((r) => {
    const payload: SealPayload = { v: 1, code: r.code, role: r.role, name: r.name, document: r.document, email: r.email, method: r.method, signedAt: r.signed_at, ip: r.ip, userAgent: r.user_agent, docHash: r.doc_hash, proposalNumber: v.number, version: v.version };
    return { ...toView(r), sealValid: sealOk(db, payload, r.seal) && r.doc_hash === recomputed };
  });
  return {
    found: true, proposalNumber: v.number, version: v.version, title: data.title, issuerName: data.snapshot?.issuer?.legalName || data.snapshot?.issuer?.name || "",
    clientName: data.snapshot?.client?.name ?? "", hashMatches: recomputed === v.doc_hash, docHash: v.doc_hash, signatures,
    complete: signatures.some((x) => x.role === "issuer") && signatures.some((x) => x.role === "client"), publicKeyPem: keys(db).publicPem,
  };
}


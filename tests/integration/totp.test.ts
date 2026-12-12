import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/service/errors";
import * as P from "@/lib/service/proposals";
import { disableTotp, enableTotp, requireOtp, startTotpSetup, totpEnabled, totpStatus } from "@/lib/service/totp";
import { listSignatures, verifyByCode } from "@/lib/service/signatures";
import { base32Decode, hotp, stepAt } from "@/lib/totp";
import { PASSWORD, mkAccount, mkDb, mkProposal } from "./helpers";

afterEach(() => vi.useRealTimers());
const code = (fn: () => unknown) => { try { fn(); } catch (e) { return e instanceof AppError ? e.code : `other:${(e as Error).message}`; } return "no-error"; };
const codeAt = (secret: string, ms: number) => hotp(base32Decode(secret), stepAt(ms));
const userOf = (db: ReturnType<typeof mkDb>, ws: string) => (db.prepare("SELECT id FROM users WHERE workspace_id=?").get(ws) as { id: string }).id;
const auth = (userId: string, otp?: string) => ({ userId, password: PASSWORD, otp, ip: "198.51.100.7", userAgent: "vitest" });

function enable(db: ReturnType<typeof mkDb>, uid: string) {
  const { secret } = startTotpSetup(db, uid, "Edrin");
  const recovery = enableTotp(db, uid, codeAt(secret, Date.now()));
  return { secret, recovery };
}

describe("autenticador (TOTP) para assinar", () => {
  it("ativar exige o primeiro código certo e entrega 8 códigos de recuperação", () => {
    const db = mkDb(); const { ws } = mkAccount(db); const uid = userOf(db, ws);
    const { secret } = startTotpSetup(db, uid, "Edrin");
    expect(totpEnabled(db, uid)).toBe(false);
    expect(code(() => enableTotp(db, uid, "000000"))).toBe("otp_invalid");
    const rec = enableTotp(db, uid, codeAt(secret, Date.now()));
    expect(rec).toHaveLength(8);
    expect(rec[0]).toMatch(/^[0-9A-F]{5}-[0-9A-F]{5}$/);
    expect(totpStatus(db, uid)).toEqual({ enabled: true, recoveryLeft: 8 });
    expect(code(() => startTotpSetup(db, uid, "Edrin"))).toBe("totp_already_enabled");
  });

  it("o segredo não fica em texto puro no banco, nem os códigos de recuperação", () => {
    const db = mkDb(); const { ws } = mkAccount(db); const uid = userOf(db, ws);
    const { secret, recovery } = enable(db, uid);
    const row = db.prepare("SELECT totp_secret FROM users WHERE id=?").get(uid) as { totp_secret: string };
    expect(row.totp_secret).not.toContain(secret);
    const hashes = (db.prepare("SELECT code_hash FROM recovery_codes").all() as { code_hash: string }[]).map((r) => r.code_hash).join(" ");
    expect(hashes).not.toContain(recovery[0].replace("-", ""));
  });

  it("com autenticador ativo, enviar exige o código; sem ele ou errado não envia (e nada fica pela metade)", () => {
    const db = mkDb(); const { ws } = mkAccount(db); const uid = userOf(db, ws);
    const { secret } = enable(db, uid);
    const p = mkProposal(db, ws);
    expect(code(() => P.sendVersion(db, ws, p.id, auth(uid)))).toBe("otp_required");
    expect(code(() => P.sendVersion(db, ws, p.id, auth(uid, "123456")))).toBe("otp_invalid");
    expect(P.getProposal(db, ws, p.id).latest.status).toBe("rascunho");
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.now() + 120_000); // passo novo: o do enable já foi usado
    const sent = P.sendVersion(db, ws, p.id, auth(uid, codeAt(secret, Date.now())));
    expect(sent.latest.status).toBe("enviada");
    const sig = listSignatures(db, sent.latest.id).find((g) => g.role === "issuer")!;
    expect(sig.method).toBe("conta_senha_e_autenticador");
    const ver = verifyByCode(db, sig.code);
    expect(ver.found && ver.hashMatches && ver.signatures.every((g) => g.sealValid)).toBe(true);
  });

  it("a senha continua obrigatória mesmo com o código certo", () => {
    const db = mkDb(); const { ws } = mkAccount(db); const uid = userOf(db, ws);
    const { secret } = enable(db, uid);
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.now() + 120_000);
    const p = mkProposal(db, ws);
    expect(code(() => P.sendVersion(db, ws, p.id, { ...auth(uid, codeAt(secret, Date.now())), password: "errada" }))).toBe("password_wrong");
  });

  it("o mesmo código não vale duas vezes", () => {
    const db = mkDb(); const { ws } = mkAccount(db); const uid = userOf(db, ws);
    const { secret } = enable(db, uid);
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.now() + 120_000);
    const c = codeAt(secret, Date.now());
    expect(requireOtp(db, uid, c)).toBe(true);
    expect(code(() => requireOtp(db, uid, c))).toBe("otp_invalid");
  });

  it("código de recuperação funciona uma vez só", () => {
    const db = mkDb(); const { ws } = mkAccount(db); const uid = userOf(db, ws);
    const { recovery } = enable(db, uid);
    expect(requireOtp(db, uid, recovery[0].toLowerCase())).toBe(true);
    expect(code(() => requireOtp(db, uid, recovery[0]))).toBe("otp_invalid");
    expect(totpStatus(db, uid).recoveryLeft).toBe(7);
  });

  it("sem autenticador, nada muda: o envio continua só com a senha", () => {
    const db = mkDb(); const { ws } = mkAccount(db); const uid = userOf(db, ws);
    const sent = P.sendVersion(db, ws, mkProposal(db, ws).id, auth(uid));
    expect(listSignatures(db, sent.latest.id)[0].method).toBe("conta_e_senha");
  });

  it("prorrogar também pede o código", () => {
    const db = mkDb(); const { ws } = mkAccount(db); const uid = userOf(db, ws);
    const p = P.sendVersion(db, ws, mkProposal(db, ws).id, auth(uid));
    const { secret } = enable(db, uid);
    expect(code(() => P.extendValidity(db, ws, p.id, 10, auth(uid)))).toBe("otp_required");
    expect(P.getProposal(db, ws, p.id).versions).toHaveLength(1); // a nova versão foi desfeita junto
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.now() + 120_000);
    expect(P.extendValidity(db, ws, p.id, 10, auth(uid, codeAt(secret, Date.now()))).latest.version).toBe(2);
  });

  it("desativar pede senha e código; depois volta a enviar só com a senha", () => {
    const db = mkDb(); const { ws } = mkAccount(db); const uid = userOf(db, ws);
    const { secret, recovery } = enable(db, uid);
    expect(code(() => disableTotp(db, uid, "errada", recovery[0]))).toBe("password_wrong");
    expect(code(() => disableTotp(db, uid, PASSWORD, "000000"))).toBe("otp_invalid");
    disableTotp(db, uid, PASSWORD, recovery[1]);
    expect(totpEnabled(db, uid)).toBe(false);
    expect(totpStatus(db, uid)).toEqual({ enabled: false, recoveryLeft: 0 });
    expect(secret).toBeTruthy();
    expect(P.sendVersion(db, ws, mkProposal(db, ws).id, auth(uid)).latest.status).toBe("enviada");
  });
});

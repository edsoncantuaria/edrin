import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setClock } from "@/lib/clock";
import { outbox } from "@/lib/mail";
import { resetLimits } from "@/lib/ratelimit";
import { accessValue, accessValueOk, confirmAccessCode, publicGate, requestAccessCode, signedToken, tokenSignatureOk } from "@/lib/service/access";
import { AppError } from "@/lib/service/errors";
import * as P from "@/lib/service/proposals";
import { mkAccount, mkDb, mkProposal, sendAs, signAs } from "./helpers";

beforeEach(() => resetLimits());
afterEach(() => setClock(null));

const codeOf = async (fn: () => unknown) => {
  try { await fn(); } catch (e) { return e instanceof AppError ? e.code : `other:${(e as Error).message}`; }
  return "no-error";
};
const lastCode = () => /\b(\d{6})\b/.exec(outbox[outbox.length - 1].text)![1];
const wrong = (code: string) => (code === "000000" ? "000001" : "000000");

function mkSent() {
  const db = mkDb();
  const { ws } = mkAccount(db);
  const p = mkProposal(db, ws);
  const sent = sendAs(db, ws, p.id);
  return { db, ws, id: p.id, token: sent.latest.token!, versionId: sent.latest.id };
}

describe("link assinado", () => {
  it("aceita o link novo, o antigo e recusa assinatura adulterada", () => {
    const token = signedToken();
    expect(token).toMatch(/^[\w-]{22}\.[\w-]{22}$/);
    expect(tokenSignatureOk(token)).toBe(true);
    expect(tokenSignatureOk(token.slice(0, 22))).toBe(true);
    expect(tokenSignatureOk(`${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`)).toBe(false);
  });

  it("link antigo de 128 bits continua abrindo, também com confirmação", async () => {
    const { db, token, versionId } = mkSent();
    const legacy = token.slice(0, 22);
    db.prepare("UPDATE versions SET token=? WHERE id=?").run(legacy, versionId);
    expect(publicGate(db, legacy)?.closed).toBeNull();
    await requestAccessCode(db, legacy, "192.0.2.1");
    expect(confirmAccessCode(db, legacy, lastCode())).toContain(".");
  });
});

describe("código de acesso", () => {
  it("vai ao e-mail da versão enviada, fica só como resumo e vale uma vez", async () => {
    const { db, token, versionId } = mkSent();
    const { emailMasked } = await requestAccessCode(db, token, "192.0.2.1");
    expect(emailMasked).toBe("c•@cliente.test");
    expect(outbox[outbox.length - 1].to).toBe("c@cliente.test");
    const code = lastCode();
    expect(JSON.stringify(db.prepare("SELECT * FROM access_codes").all())).not.toContain(`"${code}"`);
    const value = confirmAccessCode(db, token, code);
    expect(accessValueOk(value, versionId, token)).toBe(true);
    expect(await codeOf(() => confirmAccessCode(db, token, code))).toBe("code_expired");
  });

  it("vence em 10 minutos e o reenvio invalida o anterior", async () => {
    const { db, token } = mkSent();
    await requestAccessCode(db, token, "192.0.2.1");
    const first = lastCode();
    await requestAccessCode(db, token, "192.0.2.1");
    const second = lastCode();
    if (first !== second) expect(await codeOf(() => confirmAccessCode(db, token, first))).toBe("code_invalid");
    setClock(() => new Date(Date.now() + 11 * 60_000));
    expect(await codeOf(() => confirmAccessCode(db, token, second))).toBe("code_expired");
  });

  it("trava depois de 5 tentativas erradas", async () => {
    const { db, token } = mkSent();
    await requestAccessCode(db, token, "192.0.2.1");
    const code = lastCode();
    for (let i = 0; i < 5; i++) expect(await codeOf(() => confirmAccessCode(db, token, wrong(code)))).toBe("code_invalid");
    expect(await codeOf(() => confirmAccessCode(db, token, code))).toBe("too_many_attempts");
  });

  it("limita a 3 envios por link a cada 15 minutos e por IP", async () => {
    const { db, token } = mkSent();
    for (let i = 0; i < 3; i++) await requestAccessCode(db, token, `192.0.2.${i}`);
    expect(await codeOf(() => requestAccessCode(db, token, "192.0.2.9"))).toBe("too_many_codes");
    let blocked = "";
    for (let i = 0; i < 12 && !blocked; i++) {
      const other = mkSent();
      const result = await codeOf(() => requestAccessCode(other.db, other.token, "198.51.100.200"));
      if (result !== "no-error") blocked = result;
    }
    expect(blocked).toBe("too_many_codes");
  });
});

describe("cookie de acesso", () => {
  it("é preso à versão e ao link e dura 2 horas", () => {
    const value = accessValue("v1", "t1", 1_000);
    expect(accessValueOk(value, "v1", "t1", 2_000)).toBe(true);
    expect(accessValueOk(value, "v2", "t1", 2_000)).toBe(false);
    expect(accessValueOk(value, "v1", "t2", 2_000)).toBe(false);
    expect(accessValueOk(value, "v1", "t1", 1_000 + 2 * 3_600_000 + 1)).toBe(false);
    expect(accessValueOk(undefined, "v1", "t1")).toBe(false);
  });
});

describe("estado do link", () => {
  it("revogado ou inexistente não existe", async () => {
    const { db, ws, id, token } = mkSent();
    P.revokeLink(db, ws, id);
    expect(publicGate(db, token)).toBeNull();
    expect(publicGate(db, "inexistente")).toBeNull();
    expect(await codeOf(() => requestAccessCode(db, token, "192.0.2.1"))).toBe("not_found");
  });

  it("recusada, vencida e substituída fecham; aceita continua aberta depois da validade", async () => {
    const declined = mkSent();
    P.declinePublic(declined.db, declined.token, {});
    expect(publicGate(declined.db, declined.token)?.closed).toBe("declined");

    const replaced = mkSent();
    P.newVersion(replaced.db, replaced.ws, replaced.id);
    expect(publicGate(replaced.db, replaced.token)?.closed).toBe("superseded");

    const lapsed = mkSent();
    const accepted = mkSent();
    await signAs(accepted.db, accepted.token);
    setClock(() => new Date(Date.now() + 400 * 86_400_000));
    expect(publicGate(lapsed.db, lapsed.token)?.closed).toBe("expired");
    expect(publicGate(accepted.db, accepted.token)?.closed).toBeNull();
    expect(await codeOf(() => requestAccessCode(lapsed.db, lapsed.token, "192.0.2.1"))).toBe("not_found");
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { setClock } from "@/lib/clock";
import { AppError } from "@/lib/service/errors";
import * as P from "@/lib/service/proposals";
import { listSignatures, verifyByCode } from "@/lib/service/signatures";
import { updateSettings } from "@/lib/service/library";
import { mkAccount, mkDb, mkProposal, sampleData, sendAs, extendAs, signAs, CLIENT_CPF } from "./helpers";

afterEach(() => setClock(null));
const code = (fn: () => unknown) => {
  try { fn(); } catch (e) { return e instanceof AppError ? e.code : `other:${(e as Error).message}`; }
  return "no-error";
};

describe("ciclo da proposta", () => {
  it("rascunho -> enviada trava a versão e gera link e hash", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const p = mkProposal(db, ws);
    const sent = sendAs(db, ws, p.id);
    expect(sent.latest.status).toBe("enviada");
    expect(sent.latest.token).toMatch(/^[\w-]{22}\.[\w-]{22}$/); // 128 bits aleatórios + assinatura HMAC
    expect(sent.latest.docHash).toMatch(/^[0-9a-f]{64}$/);
    expect(sent.latest.data.snapshot?.client.name).toBe("Ateliê Horizonte");
    const sigs = listSignatures(db, sent.latest.id);
    expect(sigs.map((g) => g.role)).toEqual(["issuer"]);
    expect(sigs[0].docHash).toBe(sent.latest.docHash);
    expect(code(() => P.updateDraft(db, ws, p.id, { data: sampleData({ title: "outro" }) }))).toBe("version_locked");
  });

  it("não envia sem cliente nem sem itens", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const semItens = mkProposal(db, ws, { items: [] });
    expect(code(() => sendAs(db, ws, semItens.id))).toBe("items_required");
    const semCliente = P.createProposal(db, ws, { data: sampleData(), locale: "pt-BR" });
    expect(code(() => sendAs(db, ws, semCliente.id))).toBe("client_required");
  });

  it("envio exige a senha certa, perfil completo e e-mail do cliente", () => {
    const db = mkDb(); const { ws, userId } = mkAccount(db);
    const p = mkProposal(db, ws);
    expect(code(() => P.sendVersion(db, ws, p.id, { userId, password: "errada", ip: "1.1.1.1", userAgent: "t" }))).toBe("password_wrong");
    updateSettings(db, ws, { name: "Estúdio", issuerEmail: "", locale: "pt-BR", legalName: "", document: "" });
    expect(code(() => sendAs(db, ws, p.id))).toBe("issuer_incomplete");
    expect(() => updateSettings(db, ws, { name: "Estúdio", issuerEmail: "", locale: "pt-BR", legalName: "Estúdio Ltda", document: "123.456.789-00" })).toThrow();
  });

  it("editar abre v2 em rascunho; v1 continua com o próprio hash", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const p = mkProposal(db, ws);
    const v1 = sendAs(db, ws, p.id);
    const v2 = P.newVersion(db, ws, p.id);
    expect(v2.latest.version).toBe(2);
    expect(v2.latest.status).toBe("rascunho");
    expect(P.getVersion(db, ws, p.id, 1).docHash).toBe(v1.latest.docHash);
    expect(code(() => P.newVersion(db, ws, p.id))).toBe("already_draft");
  });

  it("transições inválidas dão 409", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const p = mkProposal(db, ws);
    sendAs(db, ws, p.id);
    expect(code(() => sendAs(db, ws, p.id))).toBe("invalid_transition");
  });

  it("numeração por workspace é sequencial", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    expect([mkProposal(db, ws).number, mkProposal(db, ws).number, mkProposal(db, ws).number]).toEqual([1, 2, 3]);
  });
});

describe("rascunho aceita campo incompleto; enviar exige tudo", () => {
  it("salva nome vazio e quantidade 0 sem perder o que foi digitado", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const p = mkProposal(db, ws);
    const data = sampleData({ title: "", items: [{ name: "", description: "", unit: "", group: "", optional: false, qtyH: 0, priceCents: 0 }] });
    const saved = P.updateDraft(db, ws, p.id, { data });
    expect(saved.latest.data.items[0].qtyH).toBe(0);
    expect(saved.latest.data.title).toBe("");
  });
  it("enviar com campo em branco falha com fields_missing e não trava a versão", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const p = mkProposal(db, ws);
    P.updateDraft(db, ws, p.id, { data: sampleData({ items: [{ name: "Ok", description: "", unit: "", group: "", optional: false, qtyH: 100, priceCents: 100 }, { name: "", description: "", unit: "", group: "", optional: false, qtyH: 100, priceCents: 0 }] }), clientId: p.client!.id });
    expect(code(() => sendAs(db, ws, p.id))).toBe("fields_missing");
    expect(P.getProposal(db, ws, p.id).latest.status).toBe("rascunho");
  });
});

describe("link público", () => {
  const setup = () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const sent = sendAs(db, ws, mkProposal(db, ws).id);
    return { db, ws, id: sent.id, token: sent.latest.token as string };
  };

  it("primeira abertura vira 'vista'; pré-visualizador e dono não contam", () => {
    const { db, ws, id, token } = setup();
    P.openPublic(db, token, { countView: false });
    expect(P.getProposal(db, ws, id).latest.status).toBe("enviada");
    P.openPublic(db, token, { countView: true });
    const v = P.getProposal(db, ws, id).latest;
    expect(v.status).toBe("vista");
    expect(v.viewedAt).not.toBeNull();
  });

  it("token desconhecido não revela nada", () => {
    const { db } = setup();
    expect(P.openPublic(db, "x".repeat(22), { countView: true }).kind).toBe("missing");
  });

  it("assinatura do cliente: código por e-mail, selo e idempotência", async () => {
    const { db, ws, id, token } = setup();
    const a = await signAs(db, token, "Maria Souza", CLIENT_CPF, "203.0.113.9");
    expect(a.status).toBe("aceita");
    expect(a.docHash).toBe(P.getProposal(db, ws, id).latest.docHash);
    const again = await signAs(db, token, "Outra Pessoa", CLIENT_CPF, "198.51.100.1").catch(() => null);
    expect(again === null || again.acceptedAt === a.acceptedAt).toBe(true);
    const pub = P.openPublic(db, token, { countView: false });
    expect(pub.kind === "ok" && pub.acceptance?.name).toBe("Maria Souza");
    const row = db.prepare("SELECT code, ip, doc_hash FROM signatures WHERE role='client'").get() as { code: string; ip: string; doc_hash: string };
    expect(row.ip).toBe("203.0.113.9");
    const ver = verifyByCode(db, row.code.toLowerCase().replace(/-/g, ""));
    expect(ver.found && ver.hashMatches && ver.complete && ver.signatures.every((g) => g.sealValid)).toBe(true);
  });

  it("verificação detecta documento alterado depois da assinatura", async () => {
    const { db, token } = setup();
    await signAs(db, token);
    const row = db.prepare("SELECT code FROM signatures WHERE role='client'").get() as { code: string };
    db.prepare("UPDATE versions SET data = replace(data, '\"title\":\"Site\"', '\"title\":\"Adulterado\"')").run();
    const ver = verifyByCode(db, row.code);
    expect(ver.found && ver.hashMatches).toBe(false);
    expect(ver.found && ver.signatures.some((g) => !g.sealValid)).toBe(true);
  });

  it("código errado, vencido ou sem consentimento não assina", async () => {
    const { db, token } = setup();
    const { challengeId } = await P.requestSignatureCode(db, token, { name: "Maria Souza", document: CLIENT_CPF });
    expect(code(() => P.acceptPublic(db, token, { challengeId, code: "000000", consent: true, ip: "1.1.1.1", userAgent: "t" }))).toBe("code_invalid");
    expect(code(() => P.acceptPublic(db, token, { challengeId: "x", code: "123456", consent: false, ip: "1.1.1.1", userAgent: "t" }))).toBe("consent_required");
    let t = new Date(Date.now() + 11 * 60_000);
    setClock(() => t);
    expect(code(() => P.acceptPublic(db, token, { challengeId, code: "000000", consent: true, ip: "1.1.1.1", userAgent: "t" }))).toMatch(/code_expired|not_open/);
  });

  it("pedido de código valida nome completo e CPF/CNPJ", async () => {
    const { db, token } = setup();
    await expect(P.requestSignatureCode(db, token, { name: "Maria", document: CLIENT_CPF })).rejects.toMatchObject({ code: "name_invalid" });
    await expect(P.requestSignatureCode(db, token, { name: "Maria Souza", document: "111.111.111-11" })).rejects.toMatchObject({ code: "document_invalid" });
  });

  it("recusar guarda o motivo; depois não assina", async () => {
    const { db, token } = setup();
    expect(P.declinePublic(db, token, { reason: "Fora do orçamento" }).status).toBe("recusada");
    await expect(P.requestSignatureCode(db, token, { name: "Maria Souza", document: CLIENT_CPF })).rejects.toMatchObject({ code: "not_open" });
  });

  it("comentário só em proposta aberta", async () => {
    const { db, token } = setup();
    P.commentPublic(db, token, { author: "Maria", body: "Dá para parcelar em 4x?" });
    await signAs(db, token);
    expect(code(() => P.commentPublic(db, token, { author: "Maria", body: "oi" }))).toBe("not_open");
  });

  it("versão antiga mostra aviso e não assina", async () => {
    const { db, ws, id, token } = setup();
    P.newVersion(db, ws, id);
    const pub = P.openPublic(db, token, { countView: false });
    expect(pub.kind === "ok" && pub.superseded).toBe(true);
    expect(pub.kind === "ok" && pub.canRespond).toBe(false);
    await expect(P.requestSignatureCode(db, token, { name: "Maria Souza", document: CLIENT_CPF })).rejects.toMatchObject({ code: "superseded" });
  });

  it("link revogado deixa de abrir", () => {
    const { db, ws, id, token } = setup();
    P.revokeLink(db, ws, id);
    expect(P.openPublic(db, token, { countView: false }).kind).toBe("missing");
  });
});

describe("validade", () => {
  it("expira sozinha depois do prazo e bloqueia a assinatura", async () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    let t = new Date("2026-12-01T12:00:00Z");
    setClock(() => t);
    const sent = sendAs(db, ws, mkProposal(db, ws, { validityDays: 15 }).id);
    expect(sent.latest.expiresAt).toBe("2026-12-16T12:00:00.000Z");
    t = new Date("2026-12-16T11:59:00Z");
    expect(P.getProposal(db, ws, sent.id).latest.status).toBe("enviada");
    t = new Date("2026-12-16T12:00:01Z");
    await expect(P.requestSignatureCode(db, sent.latest.token as string, { name: "Maria Souza", document: CLIENT_CPF })).rejects.toMatchObject({ code: "not_open" });
    expect(P.getProposal(db, ws, sent.id).latest.status).toBe("expirada");
  });

  it("prorrogar cria nova versão enviada com nova validade", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    let t = new Date("2026-12-01T12:00:00Z");
    setClock(() => t);
    const sent = sendAs(db, ws, mkProposal(db, ws, { validityDays: 5 }).id);
    t = new Date("2026-12-10T12:00:00Z");
    const ext = extendAs(db, ws, sent.id, 10);
    expect(ext.latest.version).toBe(2);
    expect(ext.latest.status).toBe("enviada");
    expect(ext.latest.expiresAt).toBe("2026-12-20T12:00:00.000Z");
    expect(ext.latest.token).not.toBe(sent.latest.token);
  });

  it("expirada não pode ser reenviada sem prorrogar", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    let t = new Date("2026-12-01T12:00:00Z");
    setClock(() => t);
    const sent = sendAs(db, ws, mkProposal(db, ws, { validityDays: 1 }).id);
    t = new Date("2026-12-05T00:00:00Z");
    P.getProposal(db, ws, sent.id);
    expect(code(() => sendAs(db, ws, sent.id))).toBe("use_extend");
  });
});

describe("isolamento entre workspaces", () => {
  it("outro workspace recebe 404 em tudo", () => {
    const db = mkDb(); const a = mkAccount(db, "a@edrin.test"); const b = mkAccount(db, "b@edrin.test");
    const p = mkProposal(db, a.ws);
    for (const fn of [
      () => P.getProposal(db, b.ws, p.id), () => sendAs(db, b.ws, p.id), () => P.listEvents(db, b.ws, p.id),
      () => P.updateDraft(db, b.ws, p.id, { data: sampleData() }), () => P.deleteDraft(db, b.ws, p.id),
    ]) expect(code(fn)).toBe("not_found");
    expect(P.listProposals(db, b.ws)).toHaveLength(0);
  });
  it("não usa cliente de outro workspace", () => {
    const db = mkDb(); const a = mkAccount(db, "a@edrin.test"); const b = mkAccount(db, "b@edrin.test");
    const p = mkProposal(db, a.ws);
    const clientId = p.client!.id;
    expect(code(() => P.createProposal(db, b.ws, { clientId, data: sampleData(), locale: "pt-BR" }))).toBe("client_invalid");
  });
});

describe("histórico", () => {
  it("registra criada, enviada, assinada, vista, comentada e aceita em ordem", async () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const sent = sendAs(db, ws, mkProposal(db, ws).id);
    const token = sent.latest.token as string;
    P.openPublic(db, token, { countView: true });
    P.commentPublic(db, token, { author: "Maria", body: "ok" });
    await signAs(db, token);
    expect(P.listEvents(db, ws, sent.id).map((e) => e.type).reverse()).toEqual(["created", "sent", "signed_issuer", "viewed", "commented", "accepted"]);
  });
});

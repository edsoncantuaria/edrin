import { describe, expect, it } from "vitest";
import { outbox } from "@/lib/mail";
import * as A from "@/lib/service/auth";
import * as D from "@/lib/service/data";
import * as L from "@/lib/service/library";
import * as P from "@/lib/service/proposals";
import { AppError } from "@/lib/service/errors";
import { today, results, report, sentCurrencies } from "@/lib/service/insights";
import { setClock } from "@/lib/clock";
import { mkAccount, mkDb, mkProposal, sendAs, signAs } from "./helpers";

const code = (fn: () => unknown) => {
  try { fn(); } catch (e) { return e instanceof AppError ? e.code : `other:${(e as Error).message}`; }
  return "no-error";
};

describe("conta e sessão", () => {
  it("cadastra, entra, resolve sessão e sai", () => {
    const db = mkDb(); mkAccount(db, "x@edrin.test");
    expect(code(() => A.login(db, "x@edrin.test", "errada"))).toBe("invalid_credentials");
    expect(code(() => A.login(db, "nao@existe.test", "senha-forte-1"))).toBe("invalid_credentials");
    const { userId } = A.login(db, " X@edrin.test ", "senha-forte-1");
    const tok = A.createSession(db, userId);
    expect(A.resolveSession(db, tok)?.email).toBe("x@edrin.test");
    A.destroySession(db, tok);
    expect(A.resolveSession(db, tok)).toBeNull();
  });
  it("e-mail repetido e senha curta falham", () => {
    const db = mkDb(); mkAccount(db, "x@edrin.test");
    expect(code(() => A.signup(db, { name: "n", email: "X@edrin.test", password: "senha-forte-1" }))).toBe("email_taken");
    expect(code(() => A.signup(db, { name: "n", email: "y@edrin.test", password: "curta" }))).toBe("signup_invalid");
  });
  it("sessão expira", () => {
    const db = mkDb(); const { userId } = mkAccount(db);
    setClock(() => new Date("2026-01-01T00:00:00Z"));
    const tok = A.createSession(db, userId);
    setClock(() => new Date("2026-03-01T00:00:00Z"));
    expect(A.resolveSession(db, tok)).toBeNull();
    setClock(null);
  });
  it("senha é guardada com scrypt, nunca em texto", () => {
    const db = mkDb(); mkAccount(db);
    const h = (db.prepare("SELECT password_hash h FROM users").get() as { h: string }).h;
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(h).not.toContain("senha-forte-1");
  });
  it("redefinir senha: link único, derruba sessões, não revela se o e-mail existe", async () => {
    const db = mkDb(); const { userId } = mkAccount(db, "r@edrin.test");
    const tok = A.createSession(db, userId);
    outbox.length = 0;
    await A.requestReset(db, "inexistente@edrin.test", "http://x");
    expect(outbox).toHaveLength(0);
    await A.requestReset(db, "r@edrin.test", "http://x");
    const reset = /redefinir\/([\w-]+)/.exec(outbox[0].text)![1];
    A.resetPassword(db, reset, "nova-senha-2");
    expect(A.resolveSession(db, tok)).toBeNull();
    expect(A.login(db, "r@edrin.test", "nova-senha-2").userId).toBe(userId);
    expect(code(() => A.resetPassword(db, reset, "outra-senha-3"))).toBe("reset_invalid");
  });
  it("cadastro já cria modelo e catálogo de exemplo", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    expect(L.listTemplates(db, ws)[0].name).toBe("Projeto de site");
    expect(L.listCatalog(db, ws).length).toBeGreaterThanOrEqual(3);
  });
});

describe("dados: exportar, importar, backup, apagar", () => {
  it("export -> import em outra conta preserva propostas e comentários, leva a evidência das assinaturas e nenhum token", async () => {
    const db = mkDb(); const a = mkAccount(db, "a@edrin.test"); const b = mkAccount(db, "b@edrin.test");
    const sent = sendAs(db, a.ws, mkProposal(db, a.ws).id);
    const token = sent.latest.token as string;
    P.commentPublic(db, token, { author: "Maria", body: "oi" });
    await signAs(db, token);
    const dump = JSON.parse(JSON.stringify(D.exportAll(db, a.ws)));
    expect(JSON.stringify(dump)).not.toContain(token);
    expect(JSON.stringify(dump)).not.toContain("scrypt$");
    expect(JSON.stringify(dump)).not.toContain("private_pem");
    expect(dump.proposals[0].versions[0].signatures.map((g: { role: string }) => g.role)).toEqual(["issuer", "client"]);
    const r = D.importAll(db, b.ws, dump);
    expect(r.proposals).toBe(1);
    const list = P.listProposals(db, b.ws);
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe("aceita");
    expect(P.listComments(db, b.ws, list[0].id)[0].body).toBe("oi");
    expect(P.getProposal(db, b.ws, list[0].id).latest.token).toBeNull();
  });
  it("import rejeita arquivo que não é do Edrin", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    expect(code(() => D.importAll(db, ws, { foo: 1 }))).toBe("import_invalid");
  });
  it("CSV de clientes e catálogo, com aspas e ponto e vírgula", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    expect(D.importClientsCsv(db, ws, 'nome;empresa;email\n"Silva, João";Padaria;j@x.test\nAna;;\n')).toBe(2);
    expect(L.listClients(db, ws).map((c) => c.name)).toEqual(["Ana", "Silva, João"]);
    expect(D.importCatalogCsv(db, ws, "nome,unidade,preço\nLogo,projeto,\"1.500,00\"\n")).toBe(1);
    expect(L.listCatalog(db, ws).find((i) => i.name === "Logo")?.priceCents).toBe(150000);
    expect(code(() => D.importCatalogCsv(db, ws, "nome,preço\nX,abc\n"))).toBe("csv_invalid");
  });
  it("CSV exportado neutraliza fórmulas", () => {
    expect(D.csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(D.csvCell('a,"b"')).toBe('"a,""b"""');
  });
  it("backup só leva os dados do próprio workspace", async () => {
    const db = mkDb(); const a = mkAccount(db, "a@edrin.test"); const b = mkAccount(db, "b@edrin.test");
    mkProposal(db, a.ws); mkProposal(db, b.ws);
    const buf = D.backupFile(db, a.ws);
    const { DatabaseSync } = await import("node:sqlite");
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os"); const { join } = await import("node:path");
    const f = join(mkdtempSync(join(tmpdir(), "chk-")), "b.db"); writeFileSync(f, buf);
    const copy = new DatabaseSync(f);
    expect(copy.prepare("SELECT count(*) n FROM workspaces").get()).toEqual({ n: 1 });
    expect(copy.prepare("SELECT count(*) n FROM proposals").get()).toEqual({ n: 1 });
    expect(copy.prepare("SELECT password_hash h FROM users").get()).toEqual({ h: "removido" });
    copy.close();
  });
  it("apagar conta exige o e-mail e remove tudo", () => {
    const db = mkDb(); const a = mkAccount(db, "a@edrin.test"); const b = mkAccount(db, "b@edrin.test");
    mkProposal(db, a.ws); mkProposal(db, b.ws);
    expect(code(() => D.deleteAccount(db, a.userId, "errado@x.test"))).toBe("confirm_mismatch");
    D.deleteAccount(db, a.userId, "A@edrin.test");
    const n = (t: string) => (db.prepare(`SELECT count(*) n FROM ${t}`).get() as { n: number }).n;
    expect(n("workspaces")).toBe(1);
    expect(n("users")).toBe(1);
    expect(n("proposals")).toBe(1);
    expect(n("clients")).toBe(1);
    expect(n("versions")).toBe(1);
    expect(n("events")).toBe(1);
  });
});

describe("Hoje e Resultados", () => {
  it("soma o que espera resposta e lista o que pede atenção", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    let t = new Date("2026-12-01T12:00:00Z");
    setClock(() => t);
    const p = sendAs(db, ws, mkProposal(db, ws, { validityDays: 30 }).id);
    P.openPublic(db, p.latest.token as string, { countView: true });
    t = new Date("2026-12-05T12:00:00Z");
    const h = today(db, ws);
    expect(h.waiting[0].cents).toBe(100000);
    expect(h.attention.map((a) => a.reason)).toContain("seen_no_reply");
    setClock(null);
  });
  it("não soma real com dólar: um total por moeda e relatório por moeda", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    sendAs(db, ws, mkProposal(db, ws, { currency: "BRL" }).id);
    sendAs(db, ws, mkProposal(db, ws, { currency: "USD", lang: "en" }).id);
    const h = today(db, ws);
    expect(h.waiting.map((w) => w.currency).sort()).toEqual(["BRL", "USD"]);
    expect(h.waiting.every((w) => w.cents === 100000 && w.count === 1)).toBe(true);
    expect(report(db, ws, 90, "USD").openCents).toBe(100000);
    expect(report(db, ws, 90, "USD").sent).toBe(1);
    expect(report(db, ws, 90, "BRL").sent).toBe(1);
    expect(sentCurrencies(db, ws).sort()).toEqual(["BRL", "USD"]);
  });
  it("percentual só aparece com amostra mínima", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    for (let i = 0; i < 4; i++) sendAs(db, ws, mkProposal(db, ws).id);
    expect(results(db, ws)).toMatchObject({ sent: 4, enough: false, rate: null });
    sendAs(db, ws, mkProposal(db, ws).id);
    expect(results(db, ws)).toMatchObject({ sent: 5, enough: true, rate: 0 });
  });
});

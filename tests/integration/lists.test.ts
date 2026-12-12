import { describe, expect, it } from "vitest";
import * as L from "@/lib/service/library";
import * as P from "@/lib/service/proposals";
import { report } from "@/lib/service/insights";
import { setClock } from "@/lib/clock";
import { mkAccount, mkDb, mkProposal, sampleData, sendAs, signAs } from "./helpers";

const png = "data:image/png;base64," + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]).toString("base64");
const jpg = "data:image/jpeg;base64," + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40)]).toString("base64");

describe("listas paginadas", () => {
  it("propostas: página, total, busca e filtro por status no SQL", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    for (let i = 0; i < 45; i++) mkProposal(db, ws, { title: i % 2 ? `Site ${i}` : `Logo ${i}` });
    const p1 = P.listProposalsPage(db, ws, { page: 1, size: 20 });
    expect(p1.total).toBe(45);
    expect(p1.items).toHaveLength(20);
    expect(P.listProposalsPage(db, ws, { page: 3, size: 20 }).items).toHaveLength(5);
    expect(P.listProposalsPage(db, ws, { q: "logo" }).total).toBe(23);
    expect(P.listProposalsPage(db, ws, { q: "ateliê" }).total).toBe(45); // busca no nome do cliente
    expect(P.listProposalsPage(db, ws, { status: "aceita" }).total).toBe(0);
    expect(p1.counts.rascunho).toBe(45);
  });
  it("busca trata % e _ como texto, não como curinga", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    mkProposal(db, ws, { title: "Desconto 50% hoje" }); mkProposal(db, ws, { title: "Outra" });
    expect(P.listProposalsPage(db, ws, { q: "50%" }).total).toBe(1);
    expect(P.listProposalsPage(db, ws, { q: "%" }).total).toBe(1);
    expect(P.listProposalsPage(db, ws, { q: "_" }).total).toBe(0);
  });
  it("clientes e catálogo paginam e buscam; seletor limita a 500", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    for (let i = 0; i < 30; i++) L.createClient(db, ws, { name: `Cliente ${String(i).padStart(2, "0")}`, email: `c${i}@x.test` });
    for (let i = 0; i < 30; i++) L.createCatalogItem(db, ws, { name: `Item ${i}`, priceCents: 100 * i });
    expect(L.listClientsPage(db, ws, { page: 2, size: 20 })).toMatchObject({ total: 30 });
    expect(L.listClientsPage(db, ws, { page: 2, size: 20 }).items).toHaveLength(10);
    expect(L.listClientsPage(db, ws, { q: "cliente 07" }).total).toBe(1);
    expect(L.listCatalogPage(db, ws, { q: "item 1" }).total).toBe(11 + 0);
  });
  it("isolamento: página de outro workspace vem vazia", () => {
    const db = mkDb(); const a = mkAccount(db, "a@edrin.test"); const b = mkAccount(db, "b@edrin.test");
    mkProposal(db, a.ws);
    expect(P.listProposalsPage(db, b.ws, {}).total).toBe(0);
    expect(L.listClientsPage(db, b.ws, {}).total).toBe(0);
  });
});

describe("modelos", () => {
  it("cria em branco, edita (nome e conteúdo) e não edita o de outro workspace", () => {
    const db = mkDb(); const a = mkAccount(db, "a@edrin.test"); const b = mkAccount(db, "b@edrin.test");
    const t = L.createTemplate(db, a.ws, "Meu modelo", sampleData({ title: "Meu modelo" }));
    const up = L.updateTemplate(db, a.ws, t.id, "Renomeado", sampleData({ title: "Novo", scope: "Escopo novo" }));
    expect(up.name).toBe("Renomeado");
    expect(up.data.scope).toBe("Escopo novo");
    expect(() => L.updateTemplate(db, b.ws, t.id, "x", sampleData())).toThrow();
    expect(() => L.updateTemplate(db, a.ws, t.id, "  ", sampleData())).toThrow();
    expect(L.listTemplatesPage(db, a.ws, { q: "renom" }).total).toBe(1);
  });
});

describe("logo da loja", () => {
  it("aceita PNG e JPG reais e guarda no snapshot da versão enviada", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    L.setLogo(db, ws, png);
    expect(L.getLogo(db, ws)).toBe(png);
    L.setLogo(db, ws, jpg);
    const sent = sendAs(db, ws, mkProposal(db, ws).id);
    expect(sent.latest.data.snapshot?.issuer.logo).toBe(jpg);
    L.clearLogo(db, ws);
    expect(L.getLogo(db, ws)).toBe("");
    expect(sent.latest.data.snapshot?.issuer.logo).toBe(jpg); // versão enviada não muda
  });
  it("rejeita SVG, tipo falso, arquivo grande e lixo", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const bad = (v: unknown) => expect(() => L.setLogo(db, ws, v)).toThrow();
    bad("data:image/svg+xml;base64," + Buffer.from("<svg onload=alert(1)>").toString("base64"));
    bad("data:image/png;base64," + Buffer.from("isto não é png").toString("base64"));
    bad(jpg.replace("jpeg", "png"));
    bad("data:image/png;base64," + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(800_000)]).toString("base64"));
    bad(42); bad("");
  });
});

describe("relatório", () => {
  it("soma valor fechado, em aberto e perdido; ranking de clientes e itens; motivos", async () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    setClock(() => new Date("2026-12-01T12:00:00Z"));
    const won = sendAs(db, ws, mkProposal(db, ws, { title: "Ganha" }).id);
    await signAs(db, won.latest.token as string);
    const lost = sendAs(db, ws, mkProposal(db, ws, { title: "Perdida" }).id);
    P.declinePublic(db, lost.latest.token as string, { reason: "Fora do orçamento" });
    sendAs(db, ws, mkProposal(db, ws, { title: "Aberta" }).id);
    const r = report(db, ws, 90);
    setClock(null);
    expect(r.sent).toBe(3);
    expect(r.accepted).toBe(1); expect(r.declined).toBe(1); expect(r.open).toBe(1);
    expect(r.wonCents).toBe(100000); expect(r.lostCents).toBe(100000); expect(r.openCents).toBe(100000);
    expect(r.rate).toBeNull(); // menos de 5: sem porcentagem
    expect(r.byMonth[0]).toMatchObject({ month: "2026-12", sent: 3, accepted: 1 });
    expect(r.byClient[0]).toMatchObject({ client: "Ateliê Horizonte", accepted: 1 });
    expect(r.topItems[0]).toMatchObject({ name: "Design", times: 1, cents: 100000 });
    expect(r.reasons[0]).toEqual({ reason: "Fora do orçamento", times: 1 });
  });
  it("sem envios, tudo zerado", () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const r = report(db, ws, 30);
    expect(r).toMatchObject({ sent: 0, wonCents: 0, rate: null, avgTicketCents: null });
  });
});

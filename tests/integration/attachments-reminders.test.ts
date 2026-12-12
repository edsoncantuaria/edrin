import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setClock } from "@/lib/clock";
import { outbox } from "@/lib/mail";
import { whatsappUrl } from "@/lib/whatsapp";
import { AppError } from "@/lib/service/errors";
import * as A from "@/lib/service/attachments";
import { updateSettings } from "@/lib/service/library";
import { runAutoReminders } from "@/lib/service/notifications";
import * as P from "@/lib/service/proposals";
import { mkAccount, mkDb, mkProposal, sendAs } from "./helpers";

beforeEach(() => {
  outbox.length = 0;
  setClock(() => new Date("2026-12-03T12:00:00.000Z"));
});

afterEach(() => setClock(null));

describe("anexos PDF, contagem de aberturas, WhatsApp e lembrete automático", () => {
  it("gera URLs de WhatsApp com DDI 55 automático para números brasileiros e fallback sem número", () => {
    expect(whatsappUrl("(21) 99999-8888", "Oi")).toBe("https://wa.me/5521999998888?text=Oi");
    expect(whatsappUrl("+1 (415) 555-0148", "Hello")).toBe("https://wa.me/14155550148?text=Hello");
    expect(whatsappUrl("", "Olá")).toBe("https://wa.me/?text=Ol%C3%A1");
  });

  it("anexa, lista, baixa (privado e público) e remove PDF complementar; rejeita arquivo inválido", () => {
    const db = mkDb();
    const { ws } = mkAccount(db);
    const p = mkProposal(db, ws);
    const sent = sendAs(db, ws, p.id);

    const pdf = new Uint8Array(Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF"));
    const att = A.addAttachment(db, ws, p.id, { filename: "nda-padrao.pdf", bytes: pdf });
    expect(att.filename).toBe("nda-padrao.pdf");
    expect(A.listAttachments(db, ws, p.id)).toHaveLength(1);

    const pub = A.getPublicAttachmentContent(db, sent.latest.token!, att.id);
    expect(pub.filename).toBe("nda-padrao.pdf");

    expect(() => A.addAttachment(db, ws, p.id, { filename: "fake.pdf", bytes: new Uint8Array(Buffer.from("NOT_A_PDF")) })).toThrow(AppError);

    A.deleteAttachment(db, ws, p.id, att.id);
    expect(A.listAttachments(db, ws, p.id)).toHaveLength(0);
  });

  it("conta múltiplas aberturas do cliente e dispara lembrete automático uma única vez", async () => {
    const db = mkDb();
    const { ws } = mkAccount(db);
    updateSettings(db, ws, {
      name: "Estúdio Teste",
      issuerEmail: "eu@edrin.test",
      locale: "pt-BR",
      legalName: "Estúdio Teste Ltda",
      document: "11.222.333/0001-81",
      autoRemindDays: 3,
    });

    const p = mkProposal(db, ws);
    const sent = sendAs(db, ws, p.id);
    const tok = sent.latest.token!;

    P.openPublic(db, tok, { countView: true });
    // Refresh imediato (< 60s) não infla a contagem
    P.openPublic(db, tok, { countView: true });
    setClock(() => new Date("2026-12-03T12:05:00.000Z"));
    P.openPublic(db, tok, { countView: true });
    setClock(() => new Date("2026-12-03T12:15:00.000Z"));
    P.openPublic(db, tok, { countView: true });
    const afterViews = P.getProposal(db, ws, p.id);
    expect(afterViews.viewCount).toBe(3);

    // No dia 0 ainda não dispara
    expect(await runAutoReminders(db, "https://edrin.test")).toBe(0);

    // 4 dias depois: dispara 1 vez e marca auto_reminded_at (não repete)
    setClock(() => new Date("2026-12-07T13:00:00.000Z"));
    outbox.length = 0;
    expect(await runAutoReminders(db, "https://edrin.test")).toBe(1);
    expect(outbox.some((m) => m.to === "c@cliente.test" && m.text.includes(`/p/${tok}`))).toBe(true);
    expect(await runAutoReminders(db, "https://edrin.test")).toBe(0);
  });
});

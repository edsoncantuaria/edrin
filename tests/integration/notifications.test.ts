import { beforeEach, describe, expect, it } from "vitest";
import { outbox } from "@/lib/mail";
import * as P from "@/lib/service/proposals";
import { listNotifications, markNotificationsRead, sendProposalByEmail, unreadNotificationsCount } from "@/lib/service/notifications";
import { mkAccount, mkDb, mkProposal, sendAs, signAs } from "./helpers";

beforeEach(() => { outbox.length = 0; });

describe("notificações e envio por e-mail", () => {
  it("notifica o emissor quando cliente abre, comenta e aceita, e marca como lidas", async () => {
    const db = mkDb();
    const { ws } = mkAccount(db);
    const p = mkProposal(db, ws);
    const sent = sendAs(db, ws, p.id);
    const token = sent.latest.token!;

    P.openPublic(db, token, { countView: true });
    expect(unreadNotificationsCount(db, ws)).toBe(1);
    expect(outbox.some((m) => m.subject.includes("vista"))).toBe(true);

    P.commentPublic(db, token, { author: "Marina", body: "Podemos dividir em 3x?" });
    expect(unreadNotificationsCount(db, ws)).toBe(2);

    await signAs(db, token);
    expect(unreadNotificationsCount(db, ws)).toBe(3);

    const list = listNotifications(db, ws);
    expect(list.map((n) => n.type)).toEqual(["accepted", "commented", "viewed"]);

    markNotificationsRead(db, ws, list[0].id);
    expect(unreadNotificationsCount(db, ws)).toBe(2);

    markNotificationsRead(db, ws);
    expect(unreadNotificationsCount(db, ws)).toBe(0);
  });

  it("notifica recusa e isola notificações por workspace", () => {
    const db = mkDb();
    const a = mkAccount(db, "a@edrin.test");
    const b = mkAccount(db, "b@edrin.test");
    const p = mkProposal(db, a.ws);
    const sent = sendAs(db, a.ws, p.id);

    P.declinePublic(db, sent.latest.token!, { reason: "Fora do orçamento" });
    expect(unreadNotificationsCount(db, a.ws)).toBe(1);
    expect(unreadNotificationsCount(db, b.ws)).toBe(0);
    expect(listNotifications(db, a.ws)[0].body).toContain("Fora do orçamento");
  });

  it("envia proposta e lembrete por e-mail ao cliente e registra no histórico", async () => {
    const db = mkDb();
    const { ws } = mkAccount(db);
    const p = mkProposal(db, ws);
    const sent = sendAs(db, ws, p.id);

    const r1 = await sendProposalByEmail(db, ws, p.id, { base: "https://edrin.test", kind: "proposal" });
    expect(r1.to).toBe("c@cliente.test");
    expect(outbox.some((m) => m.to === "c@cliente.test" && m.text.includes(`/p/${sent.latest.token}`))).toBe(true);

    const r2 = await sendProposalByEmail(db, ws, p.id, { base: "https://edrin.test", kind: "reminder", message: "Oi Marina, conseguiu ver?" });
    expect(r2.kind).toBe("reminder");
    expect(outbox.some((m) => m.text.includes("Oi Marina, conseguiu ver?") && m.text.includes(`/p/${sent.latest.token}`))).toBe(true);

    const events = P.listEvents(db, ws, p.id).map((e) => e.type);
    expect(events).toContain("emailed");
    expect(events).toContain("reminded_email");
  });
});

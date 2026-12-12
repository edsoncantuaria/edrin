import { openDb, type Db } from "@/lib/db";
import { signup } from "@/lib/service/auth";
import { createClient, updateSettings } from "@/lib/service/library";
import { acceptPublic, createProposal, extendValidity, requestSignatureCode, sendVersion } from "@/lib/service/proposals";
import { outbox } from "@/lib/mail";
import { emptyData, type ProposalData } from "@/lib/types";

export const mkDb = (): Db => openDb(":memory:");

export function mkAccount(db: Db, email = "a@edrin.test") {
  const { workspaceId, userId } = signup(db, { name: "Estúdio Teste", email, password: "senha-forte-1", locale: "pt-BR" });
  // perfil mínimo para poder assinar e enviar (CPF válido de teste)
  updateSettings(db, workspaceId, { name: "Estúdio Teste", issuerEmail: "", locale: "pt-BR", legalName: "Estúdio Teste Ltda", document: "529.982.247-25" });
  return { ws: workspaceId, userId };
}

export const PASSWORD = "senha-forte-1";
export const CLIENT_CPF = "111.444.777-35";
const userOf = (db: Db, ws: string): string => (db.prepare("SELECT id FROM users WHERE workspace_id=? LIMIT 1").get(ws) as { id: string }).id;
const authFor = (db: Db, ws: string) => ({ userId: userOf(db, ws), password: PASSWORD, ip: "198.51.100.7", userAgent: "vitest" });

/** Envia assinando como o único usuário do workspace. */
export const sendAs = (db: Db, ws: string, id: string) => sendVersion(db, ws, id, authFor(db, ws));
export const extendAs = (db: Db, ws: string, id: string, days?: number) => extendValidity(db, ws, id, days, authFor(db, ws));

/** Assina como cliente: pede o código, lê no e-mail registrado e confirma. */
export async function signAs(db: Db, token: string, name = "Maria Souza", document = CLIENT_CPF, ip = "203.0.113.9") {
  const { challengeId } = await requestSignatureCode(db, token, { name, document });
  const mail = outbox[outbox.length - 1];
  const code = /\b(\d{6})\b/.exec(mail.text)![1];
  return acceptPublic(db, token, { challengeId, code, consent: true, ip, userAgent: "vitest" });
}

export const sampleData = (over: Partial<ProposalData> = {}): ProposalData => ({
  ...emptyData("pt-BR"),
  title: "Site",
  items: [{ name: "Design", description: "", unit: "", group: "", optional: false, qtyH: 100, priceCents: 100000 }],
  ...over,
});

export function mkProposal(db: Db, ws: string, over: Partial<ProposalData> = {}) {
  const c = createClient(db, ws, { name: "Ateliê Horizonte", email: "c@cliente.test" });
  return createProposal(db, ws, { clientId: c.id, data: sampleData(over), locale: "pt-BR" });
}

import { isTaxId } from "./br";
import type { Locale, ProposalData } from "./types";

export type Problem = {
  /** Campo para focar no editor (atributo data-field). */
  field: string;
  /** Texto para a pessoa, já no idioma. */
  text: string;
  /** error bloqueia o envio; warning só avisa (ex.: item com valor R$ 0,00). */
  level: "error" | "warning";
};

type Ctx = {
  clientId: string; clientEmail: string;
  profile: { legalName: string; document: string };
  locale: Locale;
};

const L = {
  "pt-BR": {
    client: "Escolha o cliente", clientEmail: "O cliente precisa ter e-mail (o código de assinatura vai para ele)", legal: "Preencha a razão social ou nome completo em Conta e dados", doc: "Informe um CPF ou CNPJ válido em Conta e dados",
    title: "Dê um título à proposta", noItems: "Adicione ao menos um item que não seja opcional",
    itemName: (i: number) => `Item ${i}: falta o nome`, itemQty: (i: number) => `Item ${i}: a quantidade precisa ser maior que 0`, itemPrice: (i: number, n: string) => `Item ${i}${n ? ` (${n})` : ""}: valor R$ 0,00. Confirme se é um brinde`,
    phase: (i: number) => `Fase ${i}: falta o nome`, clause: (i: number) => `Cláusula ${i}: falta o título`,
  },
  en: {
    client: "Choose the client", clientEmail: "The client needs an email (the signature code goes there)", legal: "Fill in the legal or full name in Account", doc: "Enter a valid tax ID (CPF or CNPJ) in Account",
    title: "Give the proposal a title", noItems: "Add at least one item that is not optional",
    itemName: (i: number) => `Item ${i}: name is missing`, itemQty: (i: number) => `Item ${i}: quantity must be greater than 0`, itemPrice: (i: number, n: string) => `Item ${i}${n ? ` (${n})` : ""}: price is 0.00. Confirm it is a freebie`,
    phase: (i: number) => `Phase ${i}: name is missing`, clause: (i: number) => `Clause ${i}: title is missing`,
  },
  es: {
    client: "Elige el cliente", clientEmail: "El cliente necesita correo (el código de firma llega allí)", legal: "Completa la razón social o el nombre completo en Cuenta y datos", doc: "Escribe un CPF o CNPJ válido en Cuenta y datos",
    title: "Pon un título a la propuesta", noItems: "Añade al menos un ítem que no sea opcional",
    itemName: (i: number) => `Ítem ${i}: falta el nombre`, itemQty: (i: number) => `Ítem ${i}: la cantidad debe ser mayor que 0`, itemPrice: (i: number, n: string) => `Ítem ${i}${n ? ` (${n})` : ""}: precio 0,00. Confirma que es un obsequio`,
    phase: (i: number) => `Fase ${i}: falta el nombre`, clause: (i: number) => `Cláusula ${i}: falta el título`,
  },
} as const;

/** Tudo que falta (ou merece atenção) antes de enviar. É a mesma regra que o servidor aplica, só que dita campo a campo. */
export function proposalProblems(d: ProposalData, c: Ctx): Problem[] {
  const t = L[c.locale];
  const out: Problem[] = [];
  const err = (field: string, text: string) => out.push({ field, text, level: "error" });
  if (!c.clientId) err("client", t.client);
  else if (!c.clientEmail.trim()) err("client", t.clientEmail);
  if (!c.profile.legalName.trim()) err("profile", t.legal);
  if (!isTaxId(c.profile.document)) err("profile", t.doc);
  if (!d.title.trim()) err("title", t.title);
  if (d.items.filter((i) => !i.optional).length === 0) err("items", t.noItems);
  d.items.forEach((it, i) => {
    if (!it.name.trim()) err(`items.${i}.name`, t.itemName(i + 1));
    if (it.qtyH <= 0) err(`items.${i}.qty`, t.itemQty(i + 1));
    else if (it.priceCents === 0 && it.name.trim()) out.push({ field: `items.${i}.price`, text: t.itemPrice(i + 1, it.name.trim()), level: "warning" });
  });
  d.phases.forEach((p, i) => { if (!p.name.trim()) err(`phases.${i}.name`, t.phase(i + 1)); });
  d.clauses.forEach((cl, i) => { if (!cl.title.trim()) err(`clauses.${i}.title`, t.clause(i + 1)); });
  return out;
}

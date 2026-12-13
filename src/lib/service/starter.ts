import type { Db } from "@/lib/db";
import { createCatalogItem, createTemplate } from "./library";
import { clausePresets } from "@/lib/i18n-extra";
import { emptyData, type Locale, type ProposalData } from "@/lib/types";

/** Itens de exemplo editáveis, para o primeiro uso não começar numa tela vazia. */
function starterItems(locale: Locale) {
  const en = locale === "en";
  const items = en
    ? [
        { name: "Interface design", unit: "project", priceCents: 240000, description: "Key screens and design system." },
        { name: "Website development", unit: "project", priceCents: 380000, description: "Responsive build and deploy." },
        { name: "Revision round", unit: "round", priceCents: 40000, description: "Adjustments after delivery." },
      ]
    : [
        { name: "Design das telas", unit: "projeto", priceCents: 240000, description: "Telas principais e sistema de design." },
        { name: "Desenvolvimento do site", unit: "projeto", priceCents: 380000, description: "Site responsivo e publicação." },
        { name: "Rodada de revisão", unit: "rodada", priceCents: 40000, description: "Ajustes depois da entrega." },
      ];
  return items;
}

/** Conteúdo completo do modelo de exemplo (também usado em "Novo modelo > de exemplo"). */
export function starterTemplateData(locale: Locale): ProposalData {
  const en = locale === "en";
  const items = starterItems(locale);
  const d = emptyData(locale);
  return {
    ...d,
    title: en ? "Website project" : "Projeto de site",
    scope: en ? "Design and development of a responsive website, with one revision round." : "Design e desenvolvimento de um site responsivo, com uma rodada de revisão.",
    items: items.slice(0, 2).map((i) => ({ name: i.name, description: i.description, unit: i.unit, group: "", optional: false, qtyH: 100, priceCents: i.priceCents })),
    context: en ? "Describe the client's situation and the problem this project solves." : "Descreva a situação do cliente e o problema que este projeto resolve.",
    objectives: en ? "What the client wants to achieve\nHow success will be recognized" : "O que o cliente quer alcançar\nComo medir o resultado",
    approach: en ? "Short cycles, with a demo at the end of each one and decisions recorded in writing." : "Ciclos curtos, com demonstração ao fim de cada um e decisões registradas por escrito.",
    deliverables: en ? "Responsive website\nPublication on the client's domain" : "Site responsivo\nPublicação no domínio do cliente",
    outOfScope: en ? "Copywriting and photography\nPaid traffic and social media" : "Produção de textos e fotos\nTráfego pago e redes sociais",
    assumptions: en ? "The client sends content on time\nOne person approves each stage within 3 business days" : "O cliente envia o conteúdo no prazo\nUma pessoa aprova cada etapa em até 3 dias úteis",
    phases: en
      ? [{ name: "Discovery", duration: "1 week", description: "" }, { name: "Design", duration: "2 weeks", description: "" }, { name: "Build and launch", duration: "3 weeks", description: "" }]
      : [{ name: "Descoberta", duration: "1 semana", description: "" }, { name: "Design", duration: "2 semanas", description: "" }, { name: "Desenvolvimento e publicação", duration: "3 semanas", description: "" }],
    clauses: clausePresets[locale].filter((c) => ["revisoes", "pi"].includes(c.id)).map((c) => ({ title: c.title, body: c.body })),
    nextSteps: en ? "Sign the proposal through the link\nPay the first installment\nSend the content to start" : "Assinar a proposta pelo link\nPagar a primeira parcela\nEnviar o conteúdo para começar",
    installments: 2,
    terms: en ? "50% to start, 50% on delivery. Valid for the period shown on the cover." : "50% para começar e 50% na entrega. Válida pelo prazo indicado na capa.",
  };
}

/** Itens de exemplo editáveis, para o primeiro uso não começar numa tela vazia. */
export function seedStarter(db: Db, ws: string, locale: Locale): void {
  const en = locale === "en";
  const items = starterItems(locale);
  for (const i of items) createCatalogItem(db, ws, i);
  createTemplate(db, ws, en ? "Website project" : "Projeto de site", starterTemplateData(locale));
}

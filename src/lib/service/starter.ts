import type { Db } from "@/lib/db";
import { createCatalogItem, createTemplate } from "./library";
import { clausePresets } from "@/lib/i18n-extra";
import { emptyData, type Locale, type ProposalData } from "@/lib/types";

type Sample = {
  items: { name: string; unit: string; priceCents: number; description: string }[];
  title: string; scope: string; context: string; objectives: string; approach: string; deliverables: string; outOfScope: string; assumptions: string;
  phases: [string, string][]; nextSteps: string; terms: string;
};

const sample: Record<Locale, Sample> = {
  en: {
    items: [
      { name: "Interface design", unit: "project", priceCents: 240000, description: "Key screens and design system." },
      { name: "Website development", unit: "project", priceCents: 380000, description: "Responsive build and deploy." },
      { name: "Revision round", unit: "round", priceCents: 40000, description: "Adjustments after delivery." },
    ],
    title: "Website project",
    scope: "Design and development of a responsive website, with one revision round.",
    context: "Describe the client's situation and the problem this project solves.",
    objectives: "What the client wants to achieve\nHow success will be recognized",
    approach: "Short cycles, with a demo at the end of each one and decisions recorded in writing.",
    deliverables: "Responsive website\nPublication on the client's domain",
    outOfScope: "Copywriting and photography\nPaid traffic and social media",
    assumptions: "The client sends content on time\nOne person approves each stage within 3 business days",
    phases: [["Discovery", "1 week"], ["Design", "2 weeks"], ["Build and launch", "3 weeks"]],
    nextSteps: "Sign the proposal through the link\nPay the first installment\nSend the content to start",
    terms: "50% to start, 50% on delivery. Valid for the period shown on the cover.",
  },
  "pt-BR": {
    items: [
      { name: "Design das telas", unit: "projeto", priceCents: 240000, description: "Telas principais e sistema de design." },
      { name: "Desenvolvimento do site", unit: "projeto", priceCents: 380000, description: "Site responsivo e publicação." },
      { name: "Rodada de revisão", unit: "rodada", priceCents: 40000, description: "Ajustes depois da entrega." },
    ],
    title: "Projeto de site",
    scope: "Design e desenvolvimento de um site responsivo, com uma rodada de revisão.",
    context: "Descreva a situação do cliente e o problema que este projeto resolve.",
    objectives: "O que o cliente quer alcançar\nComo medir o resultado",
    approach: "Ciclos curtos, com demonstração ao fim de cada um e decisões registradas por escrito.",
    deliverables: "Site responsivo\nPublicação no domínio do cliente",
    outOfScope: "Produção de textos e fotos\nTráfego pago e redes sociais",
    assumptions: "O cliente envia o conteúdo no prazo\nUma pessoa aprova cada etapa em até 3 dias úteis",
    phases: [["Descoberta", "1 semana"], ["Design", "2 semanas"], ["Desenvolvimento e publicação", "3 semanas"]],
    nextSteps: "Assinar a proposta pelo link\nPagar a primeira parcela\nEnviar o conteúdo para começar",
    terms: "50% para começar e 50% na entrega. Válida pelo prazo indicado na capa.",
  },
  es: {
    items: [
      { name: "Diseño de pantallas", unit: "proyecto", priceCents: 240000, description: "Pantallas principales y sistema de diseño." },
      { name: "Desarrollo del sitio", unit: "proyecto", priceCents: 380000, description: "Sitio adaptable y publicación." },
      { name: "Ronda de revisión", unit: "ronda", priceCents: 40000, description: "Ajustes después de la entrega." },
    ],
    title: "Proyecto de sitio web",
    scope: "Diseño y desarrollo de un sitio adaptable, con una ronda de revisión.",
    context: "Describe la situación del cliente y el problema que resuelve este proyecto.",
    objectives: "Lo que el cliente quiere lograr\nCómo se medirá el resultado",
    approach: "Ciclos cortos, con una demostración al final de cada uno y decisiones registradas por escrito.",
    deliverables: "Sitio adaptable\nPublicación en el dominio del cliente",
    outOfScope: "Producción de textos y fotos\nPublicidad pagada y redes sociales",
    assumptions: "El cliente envía el contenido a tiempo\nUna persona aprueba cada etapa en hasta 3 días hábiles",
    phases: [["Descubrimiento", "1 semana"], ["Diseño", "2 semanas"], ["Desarrollo y publicación", "3 semanas"]],
    nextSteps: "Firmar la propuesta desde el enlace\nPagar la primera cuota\nEnviar el contenido para empezar",
    terms: "50% para empezar y 50% en la entrega. Válida por el plazo indicado en la portada.",
  },
};

/** Conteúdo completo do modelo de exemplo (também usado em "Novo modelo > de exemplo"). */
export function starterTemplateData(locale: Locale): ProposalData {
  const t = sample[locale];
  return {
    ...emptyData(locale),
    title: t.title,
    scope: t.scope,
    items: t.items.slice(0, 2).map((i) => ({ name: i.name, description: i.description, unit: i.unit, group: "", optional: false, qtyH: 100, priceCents: i.priceCents })),
    context: t.context,
    objectives: t.objectives,
    approach: t.approach,
    deliverables: t.deliverables,
    outOfScope: t.outOfScope,
    assumptions: t.assumptions,
    phases: t.phases.map(([name, duration]) => ({ name, duration, description: "" })),
    clauses: clausePresets[locale].filter((c) => ["revisoes", "pi"].includes(c.id)).map((c) => ({ title: c.title, body: c.body })),
    nextSteps: t.nextSteps,
    installments: 2,
    terms: t.terms,
  };
}

/** Itens de exemplo editáveis, para o primeiro uso não começar numa tela vazia. */
export function seedStarter(db: Db, ws: string, locale: Locale): void {
  for (const i of sample[locale].items) createCatalogItem(db, ws, i);
  createTemplate(db, ws, sample[locale].title, starterTemplateData(locale));
}

import type { DocProps } from "./pdf/ProposalDocument";
import { defaultCurrency, emptyData, type Locale, type ProposalData } from "./types";

/**
 * Gerador público de demonstração: preenche, vê a prévia e baixa o PDF sem conta.
 * Nada sai do navegador — o estado vive aqui e a lista de recentes na sessão.
 */
export type DemoState = {
  issuerName: string;
  issuerEmail: string;
  clientName: string;
  clientCompany: string;
  logo: string;
  data: ProposalData;
};

export type DemoRecent = { at: string; state: DemoState };

const item = (name: string, description: string, priceCents: number) => ({
  name, description, unit: "", group: "", optional: false, qtyH: 100, priceCents,
});

const demoCopy: Record<Locale, { issuer: string; title: string; scope: string; items: [string, string][]; terms: string }> = {
  en: {
    issuer: "Your studio (example)",
    title: "Website and digital menu",
    scope: "Design and build of the Ateliê Horizonte website, with the menu easy to update from the phone.\n\nIncludes one review round before launch.",
    items: [["Website design", "Home, menu and contact pages"], ["Digital menu", "QR code for the tables, editable prices"], ["Launch and training", "Domain, publishing and a 1-hour walkthrough"]],
    terms: "50% to start and the rest on delivery. Two revision rounds included; new pages are quoted separately.",
  },
  "pt-BR": {
    issuer: "Seu estúdio (exemplo)",
    title: "Site e cardápio digital",
    scope: "Design e construção do site do Ateliê Horizonte, com o cardápio fácil de atualizar pelo celular.\n\nInclui uma rodada de revisão antes de publicar.",
    items: [["Design do site", "Páginas inicial, cardápio e contato"], ["Cardápio digital", "QR code para as mesas, preços editáveis"], ["Publicação e treinamento", "Domínio, publicação e 1 hora de acompanhamento"]],
    terms: "50% para começar e o restante na entrega. Duas rodadas de revisão incluídas; páginas novas são orçadas à parte.",
  },
  es: {
    issuer: "Tu estudio (ejemplo)",
    title: "Sitio web y menú digital",
    scope: "Diseño y construcción del sitio de Ateliê Horizonte, con el menú fácil de actualizar desde el teléfono.\n\nIncluye una ronda de revisión antes de publicar.",
    items: [["Diseño del sitio", "Páginas de inicio, menú y contacto"], ["Menú digital", "Código QR para las mesas, precios editables"], ["Publicación y capacitación", "Dominio, publicación y 1 hora de acompañamiento"]],
    terms: "50% para empezar y el resto en la entrega. Dos rondas de revisión incluidas; las páginas nuevas se presupuestan aparte.",
  },
};

/** Exemplo fictício: Ateliê Horizonte, site + cardápio. Editável em tudo. */
export function exampleDemo(locale: Locale): DemoState {
  const c = demoCopy[locale];
  const prices = [180000, 90000, 60000];
  return {
    issuerName: c.issuer,
    issuerEmail: "",
    clientName: "Marina Duarte",
    clientCompany: "Ateliê Horizonte",
    logo: "",
    data: {
      ...emptyData(locale),
      title: c.title,
      scope: c.scope,
      items: c.items.map(([name, description], i) => item(name, description, prices[i])),
      installments: 3,
      entry: { type: "pct", bp: 5000 },
      validityDays: 15,
      terms: c.terms,
    },
  };
}

export type DemoProblem = "issuer" | "client" | "title" | "items" | "itemName" | "itemPrice";

/** O que falta para baixar um PDF que faça sentido. Lista vazia = pode baixar. */
export function demoProblems(s: DemoState): DemoProblem[] {
  const out: DemoProblem[] = [];
  if (!s.issuerName.trim()) out.push("issuer");
  if (!s.clientName.trim() && !s.clientCompany.trim()) out.push("client");
  if (!s.data.title.trim()) out.push("title");
  if (s.data.items.length === 0) out.push("items");
  if (s.data.items.some((i) => !i.name.trim())) out.push("itemName");
  if (s.data.items.some((i) => i.qtyH <= 0 || i.priceCents < 0)) out.push("itemPrice");
  return out;
}

/** Monta o documento do PDF (o mesmo componente do editor) a partir do formulário. */
export function demoDoc(s: DemoState, now = new Date()): DocProps {
  const expires = new Date(now.getTime() + s.data.validityDays * 86_400_000);
  return {
    data: { ...s.data, currency: s.data.currency ?? defaultCurrency(s.data.lang) },
    number: 1,
    version: 1,
    clientName: s.clientName.trim() || s.clientCompany.trim(),
    clientCompany: s.clientName.trim() ? s.clientCompany.trim() : "",
    issuerName: s.issuerName.trim(),
    issuerEmail: s.issuerEmail.trim() || undefined,
    expiresAt: expires.toISOString(),
    logo: s.logo || undefined,
    demo: true,
  };
}

/** Últimas propostas da sessão: mais nova primeiro, sem repetir a mesma, no máximo 5. */
export function pushRecent(list: DemoRecent[], entry: DemoRecent): DemoRecent[] {
  const key = (r: DemoRecent) => JSON.stringify([r.state.issuerName, r.state.clientName, r.state.clientCompany, r.state.data]);
  return [entry, ...list.filter((r) => key(r) !== key(entry))].slice(0, 5);
}

export function demoFileName(s: DemoState): string {
  const slug = (s.data.title || "proposta").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase();
  return `${slug || "proposta"}.pdf`;
}

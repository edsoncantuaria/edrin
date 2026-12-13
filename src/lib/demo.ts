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

/** Exemplo fictício da issue: Ateliê Horizonte, site + cardápio. Editável em tudo. */
export function exampleDemo(locale: Locale): DemoState {
  const en = locale === "en";
  return {
    issuerName: en ? "Your studio (example)" : "Seu estúdio (exemplo)",
    issuerEmail: "",
    clientName: "Marina Duarte",
    clientCompany: "Ateliê Horizonte",
    logo: "",
    data: {
      ...emptyData(locale),
      title: en ? "Website and digital menu" : "Site e cardápio digital",
      scope: en
        ? "Design and build of the Ateliê Horizonte website, with the menu easy to update from the phone.\n\nIncludes one review round before launch."
        : "Design e construção do site do Ateliê Horizonte, com o cardápio fácil de atualizar pelo celular.\n\nInclui uma rodada de revisão antes de publicar.",
      items: en
        ? [item("Website design", "Home, menu and contact pages", 180000), item("Digital menu", "QR code for the tables, editable prices", 90000), item("Launch and training", "Domain, publishing and a 1-hour walkthrough", 60000)]
        : [item("Design do site", "Páginas inicial, cardápio e contato", 180000), item("Cardápio digital", "QR code para as mesas, preços editáveis", 90000), item("Publicação e treinamento", "Domínio, publicação e 1 hora de acompanhamento", 60000)],
      installments: 3,
      entry: { type: "pct", bp: 5000 },
      validityDays: 15,
      terms: en
        ? "50% to start and the rest on delivery. Two revision rounds included; new pages are quoted separately."
        : "50% para começar e o restante na entrega. Duas rodadas de revisão incluídas; páginas novas são orçadas à parte.",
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

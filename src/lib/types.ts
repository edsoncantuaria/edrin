import { z } from "zod";

const money = z.number().int().min(0).max(100_000_000_00);
const bp = z.number().int().min(0).max(10_000);

/**
 * `strict` vale para enviar, salvar modelo e importar. O rascunho usa a versão frouxa (nome vazio, quantidade 0 etc.)
 * para nunca perder o que a pessoa digitou; o editor lista o que falta antes de enviar (lib/validate.ts).
 */
export type Locale = "pt-BR" | "en" | "es";
export const LOCALES = ["en", "pt-BR", "es"] as const;
export const localeSchema = z.enum(LOCALES);
export const isLocale = (v: unknown): v is Locale => (LOCALES as readonly unknown[]).includes(v);
/** Etiqueta BCP 47 usada em Intl (datas e moeda). */
export const intlTag = (l: Locale): string => (l === "pt-BR" ? "pt-BR" : l === "es" ? "es-ES" : "en-US");

export const currencySchema = z.enum(["BRL", "USD"]).default("BRL");
export type Currency = "BRL" | "USD";
/** Moeda padrão de cada idioma: inglês em dólar; português e espanhol em real. A pessoa pode trocar à vontade. */
export const defaultCurrency = (lang: Locale): Currency => (lang === "en" ? "USD" : "BRL");

const build = (strict: boolean) => {
  const req = (max: number) => (strict ? z.string().trim().min(1).max(max) : z.string().trim().max(max));
  const item = z.object({
    name: req(200),
    description: z.string().max(1000).default(""),
    unit: z.string().max(20).default(""),
    group: z.string().trim().max(120).default(""),
    optional: z.boolean().default(false),
    qtyH: z.number().int().min(strict ? 1 : 0).max(10_000_000),
    priceCents: money,
  });
  const discount = z.discriminatedUnion("type", [
    z.object({ type: z.literal("none") }),
    z.object({ type: z.literal("pct"), bp }),
    z.object({ type: z.literal("fixed"), cents: money }),
  ]);
  const phase = z.object({ name: req(160), duration: z.string().trim().max(60).default(""), description: z.string().max(1000).default("") });
  const clause = z.object({ title: req(160), body: z.string().max(4000).default("") });
  return z.object({
    title: req(200),
    /** Contexto: o que entendemos do desafio do cliente. */
    context: z.string().max(4000).default(""),
    /** Objetivos, um por linha. */
    objectives: z.string().max(4000).default(""),
    /** Como o trabalho será conduzido. */
    approach: z.string().max(4000).default(""),
    scope: z.string().max(8000).default(""),
    /** Entregáveis, um por linha. */
    deliverables: z.string().max(4000).default(""),
    /** Fora do escopo, um por linha. */
    outOfScope: z.string().max(4000).default(""),
    /** Premissas e dependências do cliente, uma por linha. */
    assumptions: z.string().max(4000).default(""),
    phases: z.array(phase).max(30).default([]),
    /** Forma de pagamento (Pix, transferência, boleto), com dados do recebedor. */
    paymentNote: z.string().max(2000).default(""),
    clauses: z.array(clause).max(20).default([]),
    nextSteps: z.string().max(3000).default(""),
    showAbout: z.boolean().default(true),
    items: z.array(item).max(100),
    discount,
    tax: z.object({ bp: z.number().int().min(0).max(5000), mode: z.enum(["added", "included"]) }),
    installments: z.number().int().min(1).max(48),
    entry: discount,
    validityDays: z.number().int().min(1).max(365),
    lang: localeSchema,
    currency: currencySchema,
    palette: z.enum(["papel", "tinta"]),
    terms: z.string().max(8000).default(""),
  });
};
export const proposalDataSchema = build(true);
export const draftDataSchema = build(false);
export const itemSchema = proposalDataSchema.shape.items.element;

export type ProposalData = z.infer<typeof proposalDataSchema>;

export type Snapshot = {
  client: { name: string; company: string; email: string; document?: string };
  issuer: { name: string; email: string; legalName?: string; document?: string; phone?: string; website?: string; address?: string; about?: string; logo?: string };
};
export type StoredData = ProposalData & { snapshot?: Snapshot };

const NEW_TITLE: Record<Locale, string> = { en: "New proposal", "pt-BR": "Nova proposta", es: "Nueva propuesta" };
export const emptyData = (lang: Locale): ProposalData => ({
  title: NEW_TITLE[lang],
  context: "",
  objectives: "",
  approach: "",
  scope: "",
  deliverables: "",
  outOfScope: "",
  assumptions: "",
  phases: [],
  paymentNote: "",
  clauses: [],
  nextSteps: "",
  showAbout: true,
  items: [],
  discount: { type: "none" },
  tax: { bp: 0, mode: "added" },
  installments: 1,
  entry: { type: "none" },
  validityDays: 15,
  lang,
  currency: defaultCurrency(lang),
  palette: "papel",
  terms: "",
});

export type ClientRow = { id: string; name: string; company: string; email: string; phone: string; document: string; notes: string; avatar: string; created_at: string };
export type VersionRow = {
  render_style?: number | null;
  id: string; proposal_id: string; version: number; status: import("./status").Status; data: string; total_cents: number;
  selected_optionals?: string;
  token: string | null; doc_hash: string | null; decline_reason: string | null; created_at: string; updated_at: string;
  sent_at: string | null; expires_at: string | null; viewed_at: string | null; responded_at: string | null;
};

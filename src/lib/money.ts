// Dinheiro em centavos inteiros. Nunca float. Arredondamento half-up, uma vez por operação.
import { intlTag, type Locale } from "./types";

/** a*b/den arredondado half-up, para inteiros não negativos. */
export function mulDiv(a: number, b: number, den: number): number {
  return Math.floor((a * b * 2 + den) / (den * 2));
}

export type Discount = { type: "none" } | { type: "pct"; bp: number } | { type: "fixed"; cents: number };
export type Tax = { bp: number; mode: "added" | "included" };
export type Entry = { type: "none" } | { type: "pct"; bp: number } | { type: "fixed"; cents: number };

export type Item = { name: string; description?: string; unit?: string; group?: string; optional?: boolean; qtyH: number; priceCents: number };

export type CalcInput = {
  items: Item[];
  discount: Discount;
  tax: Tax;
  installments: number;
  entry: Entry;
};

export type CalcResult = {
  lines: { totalCents: number }[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  entryCents: number;
  installments: number[];
};

/** qtyH: quantidade em centésimos (250 = 2,5). */
export function lineTotal(item: Item): number {
  return mulDiv(item.qtyH, item.priceCents, 100);
}

export function calculate(input: CalcInput): CalcResult {
  const lines = input.items.map((i) => ({ totalCents: lineTotal(i) }));
  const subtotalCents = lines.reduce((s, l) => s + l.totalCents, 0);

  let discountCents = 0;
  if (input.discount.type === "pct") discountCents = mulDiv(subtotalCents, input.discount.bp, 10000);
  else if (input.discount.type === "fixed") discountCents = input.discount.cents;
  discountCents = Math.min(Math.max(discountCents, 0), subtotalCents);

  const base = subtotalCents - discountCents;
  let taxCents = 0;
  let totalCents = base;
  if (input.tax.bp > 0) {
    if (input.tax.mode === "added") {
      taxCents = mulDiv(base, input.tax.bp, 10000);
      totalCents = base + taxCents;
    } else {
      // imposto já incluso no preço: informativo, não altera o total
      taxCents = base - mulDiv(base, 10000, 10000 + input.tax.bp);
    }
  }

  let entryCents = 0;
  if (input.entry.type === "pct") entryCents = mulDiv(totalCents, input.entry.bp, 10000);
  else if (input.entry.type === "fixed") entryCents = input.entry.cents;
  entryCents = Math.min(Math.max(entryCents, 0), totalCents);

  const n = Math.max(1, Math.floor(input.installments));
  const rest = totalCents - entryCents;
  const each = Math.floor(rest / n);
  const installments = Array.from({ length: n }, () => each);
  installments[n - 1] += rest - each * n; // a diferença de centavos vai para a última

  return { lines, subtotalCents, discountCents, taxCents, totalCents, entryCents, installments };
}

export function formatMoney(cents: number, locale: Locale, currency = "BRL"): string {
  return new Intl.NumberFormat(intlTag(locale), { style: "currency", currency }).format(cents / 100);
}

/** "1.234,56" ou "1234.56" -> centavos; null se inválido. */
export function parseMoney(input: string): number | null {
  const s = input.trim().replace(/[^\d.,-]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  const sep = Math.max(lastComma, lastDot);
  let intPart = s;
  let frac = "";
  if (sep >= 0 && s.length - sep - 1 <= 2) {
    intPart = s.slice(0, sep);
    frac = s.slice(sep + 1);
  }
  intPart = intPart.replace(/[.,]/g, "");
  if (!/^-?\d+$/.test(intPart || "0")) return null;
  const cents = Number(intPart || "0") * 100 + Number(frac.padEnd(2, "0") || "0") * (intPart.startsWith("-") ? -1 : 1);
  return Number.isFinite(cents) ? cents : null;
}

/** "2,5" ou "2.5" -> centésimos. */
export function parseQty(input: string): number | null {
  const n = Number(input.trim().replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

export function formatQty(qtyH: number): string {
  return qtyH % 100 === 0 ? String(qtyH / 100) : (qtyH / 100).toString().replace(".", ",");
}

/**
 * Cálculo de uma proposta inteira. Itens opcionais não entram no subtotal nem no total:
 * aparecem à parte, com o valor que somariam se o cliente os contratasse.
 */
export function calculateData(d: { items: Item[]; discount: Discount; tax: Tax; installments: number; entry: Entry }): CalcResult & { optionalCents: number } {
  const firm = d.items.filter((i) => !i.optional);
  const base = calculate({ items: firm, discount: d.discount, tax: d.tax, installments: d.installments, entry: d.entry });
  let k = 0;
  const lines = d.items.map((i) => (i.optional ? { totalCents: lineTotal(i) } : base.lines[k++]));
  const optionalCents = d.items.filter((i) => i.optional).reduce((s, i) => s + lineTotal(i), 0);
  return { ...base, lines, optionalCents };
}

/** Devolve uma cópia dos dados promovendo os índices de itens opcionais escolhidos pelo cliente para firmes. */
export function applySelectedOptionals<T extends { items: Item[] }>(d: T, selectedIndices: number[]): T {
  if (!selectedIndices.length) return d;
  const set = new Set(selectedIndices);
  return {
    ...d,
    items: d.items.map((it, i) => (it.optional && set.has(i) ? { ...it, optional: false } : it)),
  };
}

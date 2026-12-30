import { z } from "zod";
import { digits as digitsOnly, isTaxId, isPhone } from "@/lib/br";
import type { Db } from "@/lib/db";
import { nowIso } from "@/lib/clock";
import { newId } from "@/lib/crypto";
import { localeSchema, proposalDataSchema, type ClientRow, type ProposalData } from "@/lib/types";
import { badRequest, notFound } from "./errors";

// ---- Clientes ----
export const clientSchema = z.object({
  name: z.string().trim().min(1).max(160),
  company: z.string().trim().max(160).default(""),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(200)]).default(""),
  phone: z.string().trim().max(40).refine(isPhone, "phone").default(""),
  document: z.union([z.literal(""), z.string().trim().max(20).refine(isTaxId, "document")]).default(""),
  notes: z.string().max(2000).default(""),
  // Foto do cliente: data URL JPEG/PNG já reduzida no navegador (máx. ~400 KB).
  avatar: z.union([z.literal(""), z.string().max(560000).regex(/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/)]).default(""),
});
export type ClientInput = z.infer<typeof clientSchema>;

/** Lista para seletores: no máximo 500 (as telas de gestão usam listClientsPage). */
export const listClients = (db: Db, ws: string): (ClientRow & { proposals: number })[] =>
  db
    .prepare("SELECT c.*, (SELECT count(*) FROM proposals p WHERE p.client_id=c.id) AS proposals FROM clients c WHERE c.workspace_id=? ORDER BY lower(c.name) LIMIT 500")
    .all(ws) as (ClientRow & { proposals: number })[];

const likeArg = (q: string) => `%${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export function listClientsPage(db: Db, ws: string, { q = "", page = 1, size = 20 }: { q?: string; page?: number; size?: number }) {
  const w = q.trim() ? " AND (lower(c.name) LIKE ? ESCAPE '\\' OR lower(c.company) LIKE ? ESCAPE '\\' OR lower(c.email) LIKE ? ESCAPE '\\')" : "";
  const a: string[] = q.trim() ? [likeArg(q.trim()), likeArg(q.trim()), likeArg(q.trim())] : [];
  const total = (db.prepare(`SELECT count(*) AS n FROM clients c WHERE c.workspace_id=?${w}`).get(ws, ...a) as { n: number }).n;
  const items = db.prepare(`SELECT c.*, (SELECT count(*) FROM proposals p WHERE p.client_id=c.id) AS proposals FROM clients c WHERE c.workspace_id=?${w} ORDER BY lower(c.name) LIMIT ? OFFSET ?`).all(ws, ...a, size, (Math.max(1, page) - 1) * size) as (ClientRow & { proposals: number })[];
  return { items, total };
}

export function createClient(db: Db, ws: string, input: unknown): ClientRow {
  const p = clientSchema.safeParse(input);
  if (!p.success) throw badRequest("client_invalid");
  const id = newId();
  const d = p.data;
  db.prepare("INSERT INTO clients (id, workspace_id, name, company, email, phone, document, notes, avatar, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(id, ws, d.name, d.company, d.email, d.phone, d.document, d.notes, d.avatar, nowIso());
  return db.prepare("SELECT * FROM clients WHERE id=?").get(id) as ClientRow;
}

export function updateClient(db: Db, ws: string, id: string, input: unknown): ClientRow {
  const p = clientSchema.safeParse(input);
  if (!p.success) throw badRequest("client_invalid");
  const d = p.data;
  const r = db.prepare("UPDATE clients SET name=?, company=?, email=?, phone=?, document=?, notes=?, avatar=? WHERE id=? AND workspace_id=?").run(d.name, d.company, d.email, d.phone, d.document, d.notes, d.avatar, id, ws);
  if (r.changes === 0) throw notFound();
  return db.prepare("SELECT * FROM clients WHERE id=?").get(id) as ClientRow;
}

export function deleteClient(db: Db, ws: string, id: string): void {
  const r = db.prepare("DELETE FROM clients WHERE id=? AND workspace_id=?").run(id, ws);
  if (r.changes === 0) throw notFound();
}

// ---- Catálogo ----
export const catalogSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(1000).default(""),
  unit: z.string().trim().max(20).default(""),
  priceCents: z.number().int().min(0).max(100_000_000_00),
});
export type CatalogRow = { id: string; name: string; description: string; unit: string; priceCents: number };

const toCatalog = (r: Record<string, unknown>): CatalogRow => ({ id: r.id as string, name: r.name as string, description: r.description as string, unit: r.unit as string, priceCents: r.price_cents as number });

export const listCatalog = (db: Db, ws: string): CatalogRow[] =>
  (db.prepare("SELECT * FROM catalog_items WHERE workspace_id=? ORDER BY lower(name) LIMIT 500").all(ws) as Record<string, unknown>[]).map(toCatalog);

export function listCatalogPage(db: Db, ws: string, { q = "", page = 1, size = 20 }: { q?: string; page?: number; size?: number }) {
  const w = q.trim() ? " AND (lower(name) LIKE ? ESCAPE '\\' OR lower(description) LIKE ? ESCAPE '\\')" : "";
  const a: string[] = q.trim() ? [likeArg(q.trim()), likeArg(q.trim())] : [];
  const total = (db.prepare(`SELECT count(*) AS n FROM catalog_items WHERE workspace_id=?${w}`).get(ws, ...a) as { n: number }).n;
  const items = (db.prepare(`SELECT * FROM catalog_items WHERE workspace_id=?${w} ORDER BY lower(name) LIMIT ? OFFSET ?`).all(ws, ...a, size, (Math.max(1, page) - 1) * size) as Record<string, unknown>[]).map(toCatalog);
  return { items, total };
}

export function createCatalogItem(db: Db, ws: string, input: unknown): CatalogRow {
  const p = catalogSchema.safeParse(input);
  if (!p.success) throw badRequest("catalog_invalid");
  const id = newId();
  db.prepare("INSERT INTO catalog_items (id, workspace_id, name, description, unit, price_cents, created_at) VALUES (?,?,?,?,?,?,?)").run(id, ws, p.data.name, p.data.description, p.data.unit, p.data.priceCents, nowIso());
  return toCatalog(db.prepare("SELECT * FROM catalog_items WHERE id=?").get(id) as Record<string, unknown>);
}

export function updateCatalogItem(db: Db, ws: string, id: string, input: unknown): CatalogRow {
  const p = catalogSchema.safeParse(input);
  if (!p.success) throw badRequest("catalog_invalid");
  const r = db.prepare("UPDATE catalog_items SET name=?, description=?, unit=?, price_cents=? WHERE id=? AND workspace_id=?").run(p.data.name, p.data.description, p.data.unit, p.data.priceCents, id, ws);
  if (r.changes === 0) throw notFound();
  return toCatalog(db.prepare("SELECT * FROM catalog_items WHERE id=?").get(id) as Record<string, unknown>);
}

export function deleteCatalogItem(db: Db, ws: string, id: string): void {
  if (db.prepare("DELETE FROM catalog_items WHERE id=? AND workspace_id=?").run(id, ws).changes === 0) throw notFound();
}

// ---- Modelos ----
export type TemplateRow = { id: string; name: string; data: ProposalData; createdAt: string };

export const listTemplates = (db: Db, ws: string): TemplateRow[] =>
  (db.prepare("SELECT * FROM templates WHERE workspace_id=? ORDER BY lower(name)").all(ws) as { id: string; name: string; data: string; created_at: string }[]).map((r) => ({
    id: r.id, name: r.name, data: JSON.parse(r.data), createdAt: r.created_at,
  }));

export function createTemplate(db: Db, ws: string, name: string, data: ProposalData): TemplateRow {
  const n = name.trim();
  if (!n || n.length > 120) throw badRequest("template_invalid");
  const parsed = proposalDataSchema.parse(data);
  const id = newId();
  db.prepare("INSERT INTO templates (id, workspace_id, name, data, created_at) VALUES (?,?,?,?,?)").run(id, ws, n, JSON.stringify(parsed), nowIso());
  return listTemplates(db, ws).find((t) => t.id === id)!;
}

export function updateTemplate(db: Db, ws: string, id: string, name: string, data: ProposalData): TemplateRow {
  const n = name.trim();
  if (!n || n.length > 120) throw badRequest("template_invalid");
  const parsed = proposalDataSchema.safeParse(data);
  if (!parsed.success) throw badRequest("template_invalid");
  if (db.prepare("UPDATE templates SET name=?, data=? WHERE id=? AND workspace_id=?").run(n, JSON.stringify(parsed.data), id, ws).changes === 0) throw notFound();
  return getTemplate(db, ws, id);
}

export function listTemplatesPage(db: Db, ws: string, { q = "", page = 1, size = 20 }: { q?: string; page?: number; size?: number }) {
  const all = listTemplates(db, ws).filter((t) => !q.trim() || t.name.toLowerCase().includes(q.trim().toLowerCase()));
  return { items: all.slice((Math.max(1, page) - 1) * size, Math.max(1, page) * size), total: all.length };
}

export function getTemplate(db: Db, ws: string, id: string): TemplateRow {
  const t = listTemplates(db, ws).find((x) => x.id === id);
  if (!t) throw notFound();
  return t;
}

export function deleteTemplate(db: Db, ws: string, id: string): void {
  if (db.prepare("DELETE FROM templates WHERE id=? AND workspace_id=?").run(id, ws).changes === 0) throw notFound();
}

// ---- Conta ----
export const settingsSchema = z.object({
  name: z.string().trim().min(1).max(120),
  issuerEmail: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(200)]),
  locale: localeSchema,
  legalName: z.string().trim().max(160).default(""),
  document: z.union([z.literal(""), z.string().trim().max(20).refine(isTaxId, "document")]).default(""),
  phone: z.string().trim().max(40).refine(isPhone, "phone").default(""),
  website: z.string().trim().max(200).default(""),
  address: z.string().trim().max(300).default(""),
  about: z.string().max(3000).default(""),
  paymentInfo: z.string().max(2000).default(""),
  autoRemindDays: z.number().int().min(0).max(30).default(0),
});
export type Profile = { logo: string; legalName: string; document: string; phone: string; website: string; address: string; about: string; paymentInfo: string; autoRemindDays: number };
const LOGO_MAX_BYTES = 700_000;
const logoPrefix = /^data:image\/(png|jpeg);base64,/;

export const getLogo = (db: Db, ws: string): string => ((db.prepare("SELECT logo FROM workspaces WHERE id=?").get(ws) as { logo: string } | undefined)?.logo ?? "");

/** Aceita só PNG ou JPG (confere os bytes, não só o prefixo): SVG executa script e o PDF não o desenha. */
export function setLogo(db: Db, ws: string, dataUrl: unknown): void {
  if (typeof dataUrl !== "string" || !logoPrefix.test(dataUrl)) throw badRequest("logo_invalid");
  const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  const png = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const declaredPng = dataUrl.startsWith("data:image/png");
  if (bytes.length === 0 || bytes.length > LOGO_MAX_BYTES || (declaredPng ? !png : !jpg)) throw badRequest("logo_invalid");
  db.prepare("UPDATE workspaces SET logo=? WHERE id=?").run(dataUrl, ws);
}
export const clearLogo = (db: Db, ws: string): void => { db.prepare("UPDATE workspaces SET logo='' WHERE id=?").run(ws); };

export function getProfile(db: Db, ws: string): Profile {
  return db.prepare("SELECT logo, legal_name AS legalName, document, phone, website, address, about, payment_info AS paymentInfo, auto_remind_days AS autoRemindDays FROM workspaces WHERE id=?").get(ws) as Profile;
}
export function updateSettings(db: Db, ws: string, input: unknown): void {
  const p = settingsSchema.safeParse(input);
  if (!p.success) throw badRequest("settings_invalid");
  const d = p.data;
  db.prepare("UPDATE workspaces SET name=?, issuer_email=?, interface_locale=?, locale=CASE WHEN ? IN ('pt-BR','en') THEN ? ELSE locale END, legal_name=?, document=?, phone=?, website=?, address=?, about=?, payment_info=?, auto_remind_days=? WHERE id=?").run(
    d.name, d.issuerEmail, d.locale, d.locale, d.locale, d.legalName, digitsOnly(d.document), d.phone, d.website, d.address, d.about, d.paymentInfo, d.autoRemindDays, ws,
  );
}

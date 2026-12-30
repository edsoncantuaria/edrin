import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Db } from "@/lib/db";
import { tx } from "@/lib/db";
import { nowIso } from "@/lib/clock";
import { newId } from "@/lib/crypto";
import { parseMoney } from "@/lib/money";
import { proposalDataSchema, type VersionRow } from "@/lib/types";
import { AppError, badRequest } from "./errors";
import { createCatalogItem, createClient, catalogSchema, clientSchema } from "./library";
import { listProposals } from "./proposals";

export const FORMAT = "edrin-export";
/** Exports gerados quando o produto se chamava Brio continuam importáveis. */
const LEGACY_FORMAT = "brio-export";

type Rec = Record<string, unknown>;
const all = (db: Db, sql: string, ...p: (string | number)[]) => db.prepare(sql).all(...p) as Rec[];

/** Tudo do workspace, menos senha, sessões e links (token). */
export function exportAll(db: Db, ws: string) {
  const proposals = all(db, "SELECT * FROM proposals WHERE workspace_id=? ORDER BY number", ws).map((p) => ({
    ...p,
    versions: all(db, "SELECT * FROM versions WHERE proposal_id=? ORDER BY version", p.id as string).map((v) => ({
      ...v, token: null,
      // evidência das assinaturas; o selo só se verifica no servidor que o emitiu
      signatures: all(db, "SELECT role, code, name, document, email, method, signed_at, ip, doc_hash, seal FROM signatures WHERE version_id=? ORDER BY signed_at", v.id as string),
      comments: all(db, "SELECT author, body, created_at FROM comments WHERE version_id=? ORDER BY id", v.id as string),
    })),
    events: all(db, "SELECT type, meta, at, version_id FROM events WHERE proposal_id=? ORDER BY id", p.id as string),
  }));
  return {
    format: FORMAT, formatVersion: 1, exportedAt: nowIso(),
    workspace: db.prepare("SELECT name, COALESCE(interface_locale, locale) AS locale, currency, issuer_email FROM workspaces WHERE id=?").get(ws),
    clients: all(db, "SELECT * FROM clients WHERE workspace_id=?", ws),
    catalog: all(db, "SELECT * FROM catalog_items WHERE workspace_id=?", ws),
    templates: all(db, "SELECT * FROM templates WHERE workspace_id=?", ws),
    proposals,
  };
}

/** Importa um export do Edrin. Aditivo: gera ids novos e renumera as propostas. Links antigos não voltam. */
export function importAll(db: Db, ws: string, payload: unknown): { clients: number; catalog: number; templates: number; proposals: number } {
  const p = payload as ReturnType<typeof exportAll> | null;
  if (!p || (p.format !== FORMAT && p.format !== LEGACY_FORMAT) || p.formatVersion !== 1 || !Array.isArray(p.clients) || !Array.isArray(p.proposals)) throw badRequest("import_invalid", "Arquivo não é um export do Edrin.");
  return tx(db, () => {
    const clientMap = new Map<string, string>();
    const at = nowIso();
    for (const c of p.clients as Rec[]) {
      const parsed = clientSchema.safeParse(c);
      if (!parsed.success) throw badRequest("import_invalid", "Cliente inválido no arquivo.");
      const id = newId();
      clientMap.set(c.id as string, id);
      db.prepare("INSERT INTO clients (id, workspace_id, name, company, email, phone, document, notes, avatar, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(id, ws, parsed.data.name, parsed.data.company, parsed.data.email, parsed.data.phone, parsed.data.document, parsed.data.notes, parsed.data.avatar, (c.created_at as string) ?? at);
    }
    for (const c of p.catalog as Rec[]) {
      const parsed = catalogSchema.safeParse({ name: c.name, description: c.description, unit: c.unit, priceCents: c.price_cents });
      if (!parsed.success) throw badRequest("import_invalid", "Item de catálogo inválido.");
      db.prepare("INSERT INTO catalog_items (id, workspace_id, name, description, unit, price_cents, created_at) VALUES (?,?,?,?,?,?,?)").run(newId(), ws, parsed.data.name, parsed.data.description, parsed.data.unit, parsed.data.priceCents, at);
    }
    for (const t of p.templates as Rec[]) {
      const data = proposalDataSchema.safeParse(JSON.parse(t.data as string));
      if (!data.success) throw badRequest("import_invalid", "Modelo inválido.");
      db.prepare("INSERT INTO templates (id, workspace_id, name, data, created_at) VALUES (?,?,?,?,?)").run(newId(), ws, String(t.name).slice(0, 120), JSON.stringify(data.data), at);
    }
    for (const pr of p.proposals as (Rec & { versions: (Rec & { comments: Rec[] })[]; events: Rec[] })[]) {
      const seq = (db.prepare("UPDATE workspaces SET proposal_seq = proposal_seq + 1 WHERE id=? RETURNING proposal_seq").get(ws) as { proposal_seq: number }).proposal_seq;
      const pid = newId();
      db.prepare("INSERT INTO proposals (id, workspace_id, client_id, number, created_at) VALUES (?,?,?,?,?)").run(pid, ws, clientMap.get(pr.client_id as string) ?? null, seq, (pr.created_at as string) ?? at);
      const vmap = new Map<string, string>();
      for (const v of pr.versions) {
        const data = proposalDataSchema.safeParse({ ...JSON.parse(v.data as string), snapshot: undefined });
        if (!data.success) throw badRequest("import_invalid", "Proposta inválida no arquivo.");
        const stored = { ...JSON.parse(v.data as string) };
        const vid = newId();
        vmap.set(v.id as string, vid);
        const r = v as unknown as VersionRow;
        db.prepare("INSERT INTO versions (id, proposal_id, version, status, data, total_cents, token, doc_hash, decline_reason, created_at, updated_at, sent_at, expires_at, viewed_at, responded_at, render_style) VALUES (?,?,?,?,?,?,NULL,?,?,?,?,?,?,?,?,?)").run(
          vid, pid, r.version, r.status, JSON.stringify(stored), r.total_cents, r.doc_hash, r.decline_reason, r.created_at, r.updated_at, r.sent_at, r.expires_at, r.viewed_at, r.responded_at,
        );
        for (const c of v.comments) db.prepare("INSERT INTO comments (version_id, author, body, created_at) VALUES (?,?,?,?)").run(vid, c.author as string, c.body as string, c.created_at as string);
      }
      for (const e of pr.events) db.prepare("INSERT INTO events (proposal_id, version_id, type, meta, at) VALUES (?,?,?,?,?)").run(pid, vmap.get(e.version_id as string) ?? null, e.type as string, e.meta as string, e.at as string);
    }
    return { clients: p.clients.length, catalog: p.catalog.length, templates: p.templates.length, proposals: p.proposals.length };
  });
}

// ---- CSV ----
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let q = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '"' && src[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === "," || ch === ";") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cur); cur = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

export const csvCell = (v: string | number): string => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutraliza fórmula em planilha
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function importClientsCsv(db: Db, ws: string, text: string): number {
  const rows = parseCsv(text);
  if (rows.length < 2) throw badRequest("csv_invalid", "CSV sem linhas.");
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (n: string) => head.indexOf(n);
  if (col("name") < 0 && col("nome") < 0) throw badRequest("csv_invalid", "Falta a coluna name/nome.");
  const ix = { name: Math.max(col("name"), col("nome")), company: Math.max(col("company"), col("empresa")), email: col("email"), phone: Math.max(col("phone"), col("telefone")) };
  return tx(db, () => {
    let n = 0;
    for (const r of rows.slice(1)) {
      createClient(db, ws, { name: r[ix.name] ?? "", company: ix.company >= 0 ? r[ix.company] ?? "" : "", email: ix.email >= 0 ? r[ix.email] ?? "" : "", phone: ix.phone >= 0 ? r[ix.phone] ?? "" : "" });
      n++;
    }
    return n;
  });
}

export function importCatalogCsv(db: Db, ws: string, text: string): number {
  const rows = parseCsv(text);
  if (rows.length < 2) throw badRequest("csv_invalid", "CSV sem linhas.");
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const find = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const ix = { name: find("name", "nome"), unit: find("unit", "unidade"), price: find("price", "preco", "preço"), description: find("description", "descricao", "descrição") };
  if (ix.name < 0 || ix.price < 0) throw badRequest("csv_invalid", "Faltam as colunas name/nome e price/preço.");
  return tx(db, () => {
    let n = 0;
    for (const r of rows.slice(1)) {
      const cents = parseMoney(r[ix.price] ?? "");
      if (cents === null) throw badRequest("csv_invalid", `Preço inválido na linha ${n + 2}.`);
      createCatalogItem(db, ws, { name: r[ix.name] ?? "", unit: ix.unit >= 0 ? r[ix.unit] ?? "" : "", description: ix.description >= 0 ? r[ix.description] ?? "" : "", priceCents: cents });
      n++;
    }
    return n;
  });
}

export function proposalsCsv(db: Db, ws: string): string {
  const head = ["numero", "titulo", "cliente", "versao", "status", "total", "enviada_em", "validade", "atualizada_em"];
  const lines = listProposals(db, ws).map((p) => [p.number, p.title, p.clientName, p.version, p.status, (p.totalCents / 100).toFixed(2), p.sentAt ?? "", p.expiresAt ?? "", p.updatedAt].map(csvCell).join(","));
  return [head.join(","), ...lines].join("\n") + "\n";
}

/** Banco SQLite só com os dados deste workspace (sem senha, sessões nem links). */
export function backupFile(db: Db, ws: string): Buffer {
  const dir = mkdtempSync(join(tmpdir(), "edrin-bkp-"));
  const target = join(dir, "backup.db");
  try {
    db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
    const copy = new DatabaseSync(target);
    copy.exec("PRAGMA foreign_keys = ON");
    copy.prepare("DELETE FROM workspaces WHERE id != ?").run(ws);
    copy.exec("DELETE FROM sessions; DELETE FROM password_resets; DELETE FROM access_codes; UPDATE users SET password_hash='removido'; UPDATE versions SET token=NULL");
    copy.exec("VACUUM");
    copy.close();
    return readFileSync(target);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Apaga a conta e tudo que depende dela, numa transação. Exige digitar o e-mail. */
export function deleteAccount(db: Db, userId: string, confirmEmail: string): void {
  tx(db, () => {
    const u = db.prepare("SELECT email, workspace_id FROM users WHERE id=?").get(userId) as { email: string; workspace_id: string } | undefined;
    if (!u) throw new AppError(404, "not_found");
    if (u.email !== confirmEmail.trim().toLowerCase()) throw badRequest("confirm_mismatch", "O e-mail digitado não confere.");
    db.prepare("DELETE FROM workspaces WHERE id=?").run(u.workspace_id);
  });
}

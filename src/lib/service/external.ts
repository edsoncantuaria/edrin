import type { Db } from "@/lib/db";
import { tx } from "@/lib/db";
import { nowIso } from "@/lib/clock";
import { createHash } from "node:crypto";
import { pdfTextCompact, readPdfSignatures, type PdfSignature } from "@/lib/pades";
import { AppError, badRequest } from "./errors";
import { latestRow, logEvent, ownedProposal } from "./proposals";

export const MAX_SIGNED_PDF = 10 * 1024 * 1024;

export type ExternalSignature = { filename: string; sha256: string; size: number; uploadedAt: string; signatures: PdfSignature[] };

type Row = { filename: string; sha256: string; size: number; signatures: string; uploaded_at: string };
const toView = (r: Row): ExternalSignature => ({ filename: r.filename, sha256: r.sha256, size: r.size, uploadedAt: r.uploaded_at, signatures: JSON.parse(r.signatures) as PdfSignature[] });

export function getExternalSignature(db: Db, versionId: string): ExternalSignature | null {
  const r = db.prepare("SELECT filename, sha256, size, signatures, uploaded_at FROM external_signatures WHERE version_id=?").get(versionId) as Row | undefined;
  return r ? toView(r) : null;
}

export function getExternalPdf(db: Db, ws: string, proposalId: string): { filename: string; pdf: Buffer } {
  ownedProposal(db, ws, proposalId);
  const v = latestRow(db, proposalId);
  const r = db.prepare("SELECT filename, pdf FROM external_signatures WHERE version_id=?").get(v.id) as { filename: string; pdf: Uint8Array } | undefined;
  if (!r) throw new AppError(404, "not_found");
  return { filename: r.filename, pdf: Buffer.from(r.pdf) };
}

/**
 * Anexa o PDF assinado fora do Edrin (gov.br ou certificado ICP-Brasil) à versão enviada.
 * Recusa se não for PDF, se não tiver assinatura, se a assinatura estiver quebrada ou se for de outro documento
 * (o hash desta versão precisa estar impresso nele).
 */
export async function attachSignedPdf(db: Db, ws: string, proposalId: string, input: { filename: string; bytes: Buffer }): Promise<ExternalSignature> {
  const p = ownedProposal(db, ws, proposalId);
  const v = latestRow(db, proposalId);
  if (!v.doc_hash) throw badRequest("signed_pdf_not_sent");
  const buf = input.bytes;
  if (buf.length === 0 || buf.length > MAX_SIGNED_PDF || buf.subarray(0, 5).toString("latin1") !== "%PDF-") throw badRequest("signed_pdf_invalid");
  const signatures = readPdfSignatures(buf);
  if (signatures.length === 0) throw badRequest("signed_pdf_unsigned");
  if (signatures.some((s) => !s.digestOk || !s.signatureOk)) throw badRequest("signed_pdf_broken");
  let text: string;
  try { text = await pdfTextCompact(buf); } catch { throw badRequest("signed_pdf_invalid"); }
  if (!text.includes(v.doc_hash.toLowerCase())) throw badRequest("signed_pdf_mismatch");

  const filename = input.filename.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "proposta-assinada.pdf";
  tx(db, () => {
    db.prepare("DELETE FROM external_signatures WHERE version_id=?").run(v.id);
    db.prepare("INSERT INTO external_signatures (version_id, filename, sha256, size, pdf, signatures, uploaded_at) VALUES (?,?,?,?,?,?,?)").run(v.id, filename, createHash("sha256").update(buf).digest("hex"), buf.length, buf, JSON.stringify(signatures), nowIso());
    logEvent(db, p.id, v.id, "external_signed", { signers: signatures.map((s) => s.signer) });
  });
  return getExternalSignature(db, v.id)!;
}

export function removeSignedPdf(db: Db, ws: string, proposalId: string): void {
  const p = ownedProposal(db, ws, proposalId);
  const v = latestRow(db, proposalId);
  tx(db, () => {
    db.prepare("DELETE FROM external_signatures WHERE version_id=?").run(v.id);
    logEvent(db, p.id, v.id, "external_signed_removed");
  });
}

import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/service/errors";
import { attachSignedPdf, getExternalPdf, getExternalSignature, removeSignedPdf } from "@/lib/service/external";
import * as P from "@/lib/service/proposals";
import { mkAccount, mkDb, mkProposal, sendAs } from "./helpers";
import { signedPdf, unsignedPdf } from "../helpers/signedPdf";

const code = async (fn: () => Promise<unknown> | unknown) => { try { await fn(); } catch (e) { return e instanceof AppError ? e.code : `other:${(e as Error).message}`; } return "no-error"; };

describe("PDF assinado fora do Edrin (gov.br / ICP-Brasil)", () => {
  it("aceita o PDF assinado do documento enviado e guarda o resultado", async () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const p = sendAs(db, ws, mkProposal(db, ws).id);
    const r = await attachSignedPdf(db, ws, p.id, { filename: "proposta assinada.pdf", bytes: signedPdf(p.latest.docHash!) });
    expect(r.signatures[0]).toMatchObject({ digestOk: true, signatureOk: true });
    expect(r.filename).toBe("proposta assinada.pdf");
    expect(getExternalSignature(db, p.latest.id)?.sha256).toBe(r.sha256);
    expect(getExternalPdf(db, ws, p.id).pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(P.listEvents(db, ws, p.id).some((e) => e.type === "external_signed")).toBe(true);
  });
  it("recusa rascunho, arquivo que não é PDF, PDF sem assinatura, adulterado e de outro documento", async () => {
    const db = mkDb(); const { ws } = mkAccount(db);
    const draft = mkProposal(db, ws);
    expect(await code(() => attachSignedPdf(db, ws, draft.id, { filename: "a.pdf", bytes: signedPdf("x".repeat(64)) }))).toBe("signed_pdf_not_sent");
    const p = sendAs(db, ws, mkProposal(db, ws).id);
    const h = p.latest.docHash!;
    expect(await code(() => attachSignedPdf(db, ws, p.id, { filename: "a.pdf", bytes: Buffer.from("texto qualquer") }))).toBe("signed_pdf_invalid");
    expect(await code(() => attachSignedPdf(db, ws, p.id, { filename: "a.pdf", bytes: unsignedPdf(h) }))).toBe("signed_pdf_unsigned");
    expect(await code(() => attachSignedPdf(db, ws, p.id, { filename: "a.pdf", bytes: signedPdf(h, { tamperAfter: true }) }))).toBe("signed_pdf_broken");
    expect(await code(() => attachSignedPdf(db, ws, p.id, { filename: "a.pdf", bytes: signedPdf("f".repeat(64)) }))).toBe("signed_pdf_mismatch");
    expect(getExternalSignature(db, p.latest.id)).toBeNull();
  });
  it("outro workspace não vê nem anexa; substituir troca o arquivo; remover apaga", async () => {
    const db = mkDb(); const a = mkAccount(db); const b = mkAccount(db, "outra@conta.test");
    const p = sendAs(db, a.ws, mkProposal(db, a.ws).id);
    const h = p.latest.docHash!;
    expect(await code(() => attachSignedPdf(db, b.ws, p.id, { filename: "a.pdf", bytes: signedPdf(h) }))).toBe("not_found");
    await attachSignedPdf(db, a.ws, p.id, { filename: "um.pdf", bytes: signedPdf(h, { name: "UM:1" }) });
    const second = await attachSignedPdf(db, a.ws, p.id, { filename: "dois.pdf", bytes: signedPdf(h, { name: "DOIS:2" }) });
    expect(second.filename).toBe("dois.pdf");
    expect(second.signatures[0].signer).toBe("DOIS:2");
    expect(() => getExternalPdf(db, b.ws, p.id)).toThrow();
    removeSignedPdf(db, a.ws, p.id);
    expect(getExternalSignature(db, p.latest.id)).toBeNull();
  });
});

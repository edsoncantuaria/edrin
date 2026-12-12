import { getDb } from "@/lib/db";
import { json, route } from "@/lib/http";
import { limits } from "@/lib/ratelimit";
import { attachSignedPdf, getExternalPdf, MAX_SIGNED_PDF, removeSignedPdf } from "@/lib/service/external";
import { badRequest } from "@/lib/service/errors";

// PDF assinado fora do Edrin (gov.br / ICP-Brasil). O corpo é o próprio PDF; o nome vai em X-Filename.
export const POST = route(async (req, { session, params }) => {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > MAX_SIGNED_PDF) throw badRequest("signed_pdf_invalid");
  const bytes = Buffer.from(await req.arrayBuffer());
  const name = decodeURIComponent(req.headers.get("x-filename") ?? "proposta-assinada.pdf");
  return json(await attachSignedPdf(getDb(), session!.workspaceId, params.id, { filename: name, bytes }));
}, { auth: true, limit: { key: "signed-pdf", max: limits.login, windowMs: 60_000 } });

export const GET = route((_req, { session, params }) => {
  const f = getExternalPdf(getDb(), session!.workspaceId, params.id);
  return new Response(new Uint8Array(f.pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${f.filename}"`, "Cache-Control": "no-store" } });
}, { auth: true });

export const DELETE = route((_req, { session, params }) => {
  removeSignedPdf(getDb(), session!.workspaceId, params.id);
  return json({ ok: true });
}, { auth: true });

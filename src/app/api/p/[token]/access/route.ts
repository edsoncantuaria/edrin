import { getDb } from "@/lib/db";
import { body, clientIp, json, route } from "@/lib/http";
import { grantAccess } from "@/lib/public-access";
import { limits } from "@/lib/ratelimit";
import { confirmAccessCode, requestAccessCode } from "@/lib/service/access";

const limit = { key: "access", max: limits.publicLink, windowMs: 60_000 };

// Pede o código de acesso enviado ao e-mail do cliente.
export const POST = route(async (_req, { params }) => json(await requestAccessCode(getDb(), params.token, await clientIp())), { limit });

// Confere o código e libera a proposta neste navegador.
export const PUT = route(async (req, { params }) => {
  const b = await body<{ code?: string }>(req);
  await grantAccess(params.token, confirmAccessCode(getDb(), params.token, String(b.code ?? "")));
  return json({ ok: true });
}, { limit });

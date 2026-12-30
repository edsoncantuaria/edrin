import { headers } from "next/headers";
import { requireAccess } from "@/lib/public-access";
import { getDb } from "@/lib/db";
import { body, clientIp, json, route } from "@/lib/http";
import { limits } from "@/lib/ratelimit";
import { acceptPublic } from "@/lib/service/proposals";

// Assinar como cliente: código enviado por e-mail + consentimento.
export const POST = route(async (req, { params }) => {
  await requireAccess(getDb(), params.token, "act");
  const b = await body<{ challengeId?: string; code?: string; consent?: boolean; selectedOptionals?: number[] }>(req);
  const ua = (await headers()).get("user-agent") ?? "";
  const selectedOptionals = Array.isArray(b.selectedOptionals) ? b.selectedOptionals.map(Number).filter(Number.isInteger) : [];
  return json(acceptPublic(getDb(), params.token, { challengeId: String(b.challengeId ?? ""), code: String(b.code ?? ""), consent: b.consent === true, selectedOptionals, ip: await clientIp(), userAgent: ua }));
}, { limit: { key: "public", max: limits.publicLink, windowMs: 60_000 } });

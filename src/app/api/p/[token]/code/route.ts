import { requireAccess } from "@/lib/public-access";
import { getDb } from "@/lib/db";
import { body, json, route } from "@/lib/http";
import { limits } from "@/lib/ratelimit";
import { requestSignatureCode } from "@/lib/service/proposals";

export const POST = route(async (req, { params }) => {
  await requireAccess(getDb(), params.token, "act");
  const b = await body<{ name?: string; document?: string }>(req);
  return json(await requestSignatureCode(getDb(), params.token, { name: String(b.name ?? ""), document: String(b.document ?? "") }));
}, { limit: { key: "code", max: limits.signup, windowMs: 60_000 } });

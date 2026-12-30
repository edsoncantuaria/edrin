import { requireAccess } from "@/lib/public-access";
import { getDb } from "@/lib/db";
import { body, json, route } from "@/lib/http";
import { limits } from "@/lib/ratelimit";
import { declinePublic } from "@/lib/service/proposals";

export const POST = route(async (req, { params }) => {
  await requireAccess(getDb(), params.token, "act");
  const b = await body<{ reason?: string }>(req);
  return json(declinePublic(getDb(), params.token, { reason: String(b.reason ?? "") }));
}, { limit: { key: "public", max: limits.publicLink, windowMs: 60_000 } });

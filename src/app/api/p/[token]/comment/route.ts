import { requireAccess } from "@/lib/public-access";
import { getDb } from "@/lib/db";
import { body, json, route } from "@/lib/http";
import { limits } from "@/lib/ratelimit";
import { commentPublic } from "@/lib/service/proposals";

export const POST = route(async (req, { params }) => {
  await requireAccess(getDb(), params.token, "act");
  const b = await body<{ author?: string; body?: string }>(req);
  commentPublic(getDb(), params.token, { author: String(b.author ?? ""), body: String(b.body ?? "") });
  return json({ ok: true }, 201);
}, { limit: { key: "public", max: limits.publicLink, windowMs: 60_000 } });

import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAccess } from "@/lib/public-access";
import { route } from "@/lib/http";
import { limits } from "@/lib/ratelimit";
import { getPublicAttachmentContent } from "@/lib/service/attachments";

export const GET = route(async (_req, { params }) => {
  await requireAccess(getDb(), params.token, "read");
  const { bytes, filename } = getPublicAttachmentContent(getDb(), params.token, params.attId);
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}, { limit: { key: "public_att", max: limits.publicLink, windowMs: 60_000 } });

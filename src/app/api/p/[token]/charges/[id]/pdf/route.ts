import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAccess } from "@/lib/public-access";
import { route } from "@/lib/http";
import { limits } from "@/lib/ratelimit";
import { getPublicChargePdf } from "@/lib/service/charges";

export const GET = route(async (_req, { params }) => {
  await requireAccess(getDb(), params.token, "read");
  const { bytes, filename } = getPublicChargePdf(getDb(), params.token, params.id);
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}, { limit: { key: "public_pdf", max: limits.publicLink, windowMs: 60_000 } });

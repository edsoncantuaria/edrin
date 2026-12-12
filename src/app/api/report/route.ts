import { getDb } from "@/lib/db";
import { route } from "@/lib/http";
import { report, reportCsv } from "@/lib/service/insights";

const PERIODS = new Set([0, 30, 90, 365]);

export const GET = route((req, { session }) => {
  const raw = Number(new URL(req.url).searchParams.get("period") ?? "90");
  const days = PERIODS.has(raw) ? raw : 90;
  const cur = new URL(req.url).searchParams.get("moeda") === "USD" ? "USD" : "BRL";
  const csv = reportCsv(report(getDb(), session!.workspaceId, days, cur));
  return new Response(`﻿${csv}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="relatorio-edrin-${days || "tudo"}-${cur}.csv"` } });
}, { auth: true });

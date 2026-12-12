import { getDb } from "@/lib/db";
import { route } from "@/lib/http";
import { exportAll, proposalsCsv } from "@/lib/service/data";

export const GET = route((req, { session }) => {
  const db = getDb();
  const ws = session!.workspaceId;
  const format = new URL(req.url).searchParams.get("format");
  const day = new Date().toISOString().slice(0, 10);
  if (format === "csv") {
    return new Response(proposalsCsv(db, ws), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="edrin-propostas-${day}.csv"`, "Cache-Control": "no-store" } });
  }
  return new Response(JSON.stringify(exportAll(db, ws), null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="edrin-export-${day}.json"`, "Cache-Control": "no-store" } });
}, { auth: true });

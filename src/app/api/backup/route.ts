import { getDb } from "@/lib/db";
import { route } from "@/lib/http";
import { backupFile } from "@/lib/service/data";

export const GET = route((_r, { session }) => {
  const day = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(backupFile(getDb(), session!.workspaceId)), {
    headers: { "Content-Type": "application/vnd.sqlite3", "Content-Disposition": `attachment; filename="edrin-backup-${day}.db"`, "Cache-Control": "no-store" },
  });
}, { auth: true });

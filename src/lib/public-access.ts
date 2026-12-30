import { cookies } from "next/headers";
import type { Db } from "@/lib/db";
import { cookieSecure, getSession } from "@/lib/http";
import { ACCESS_TTL_MS, accessCookieName, accessValueOk, publicGate, type Gate } from "@/lib/service/access";
import { AppError, notFound } from "@/lib/service/errors";

export type Access = { gate: Gate; owner: boolean; confirmed: boolean };

/** Quem está pedindo: dono do espaço (só leitura), cliente confirmado ou ninguém. */
export async function publicAccess(db: Db, token: string): Promise<Access | null> {
  const gate = publicGate(db, token);
  if (!gate) return null;
  const owner = (await getSession())?.workspaceId === gate.workspaceId;
  const confirmed = accessValueOk((await cookies()).get(accessCookieName(token))?.value, gate.versionId, token);
  return { gate, owner, confirmed };
}

/** Porta das APIs públicas. `read` aceita o dono em pré-visualização; ações exigem o cliente confirmado. */
export async function requireAccess(db: Db, token: string, mode: "read" | "act"): Promise<void> {
  const access = await publicAccess(db, token);
  if (!access) throw notFound();
  if (access.gate.closed) throw new AppError(409, access.gate.closed === "superseded" ? "superseded" : "not_open");
  if (!access.confirmed && !(mode === "read" && access.owner)) throw new AppError(401, "access_required");
}

export async function grantAccess(token: string, value: string): Promise<void> {
  (await cookies()).set(accessCookieName(token), value, { httpOnly: true, sameSite: "lax", secure: cookieSecure(), path: "/", maxAge: ACCESS_TTL_MS / 1000 });
}

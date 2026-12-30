import { pickIp } from "@/lib/ip";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getDb } from "@/lib/db";
import { createSession, destroySession, resolveSession, SESSION_DAYS, type SessionUser } from "@/lib/service/auth";
import { AppError } from "@/lib/service/errors";
import { hit } from "@/lib/ratelimit";

/** Nome mantido do tempo do Brio: renomear derrubaria as sessões abertas. */
export const COOKIE = "brio_session";

export async function getSession(): Promise<SessionUser | null> {
  const c = await cookies();
  return resolveSession(getDb(), c.get(COOKIE)?.value);
}

export async function requireSession(): Promise<SessionUser> {
  const s = await getSession();
  if (!s) redirect("/entrar");
  return s;
}

/** Cookie Secure em produção, a menos que o endereço público configurado seja http (ambiente de teste local). */
export function cookieSecure(): boolean {
  const base = process.env.BRIO_BASE_URL;
  return base ? base.startsWith("https:") : process.env.NODE_ENV === "production";
}

export async function startSession(userId: string): Promise<void> {
  const token = createSession(getDb(), userId);
  const c = await cookies();
  c.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: cookieSecure(), path: "/", maxAge: SESSION_DAYS * 86400 });
}

export async function endSession(): Promise<void> {
  const c = await cookies();
  destroySession(getDb(), c.get(COOKIE)?.value);
  c.delete(COOKIE);
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return pickIp(h.get("cf-connecting-ip"), h.get("x-forwarded-for"));
}

/** Bloqueia mutação vinda de outra origem. Sem Origin só passa se o navegador não declarou outro site. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  const site = req.headers.get("sec-fetch-site");
  return !site || site === "same-origin" || site === "none";
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export function fail(e: unknown) {
  if (e instanceof AppError) return json({ error: e.code, message: e.message }, e.status);
  if (e instanceof ZodError) return json({ error: "validation", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, 400);
  console.error(e);
  return json({ error: "internal" }, 500);
}

type Ctx = { params: Promise<Record<string, string>> };
type Handler = (req: Request, ctx: { params: Record<string, string>; session: SessionUser | null }) => Promise<Response> | Response;

/** Envolve um handler: origem, sessão, limite por IP e tradução de erros. */
export function route(handler: Handler, opts: { auth?: boolean; limit?: { key: string; max: () => number; windowMs: number } } = {}) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD" && !sameOrigin(req)) return json({ error: "bad_origin" }, 403);
      if (opts.limit) {
        const ip = await clientIp();
        if (!hit(`${opts.limit.key}:${ip}`, opts.limit.max(), opts.limit.windowMs)) return json({ error: "rate_limited" }, 429);
      }
      const session = await getSession();
      if (opts.auth && !session) return json({ error: "unauthorized" }, 401);
      return await handler(req, { params: await ctx.params, session });
    } catch (e) {
      return fail(e);
    }
  };
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new AppError(400, "bad_json");
  }
}

export function baseUrl(req: Request): string {
  const proto = req.headers.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http");
  return process.env.BRIO_BASE_URL ?? `${proto}://${req.headers.get("x-forwarded-host") ?? req.headers.get("host")}`;
}

/** Base pública da aplicação nas páginas de servidor (para montar o link do cliente). */
export async function serverBase(): Promise<string> {
  if (process.env.BRIO_BASE_URL) return process.env.BRIO_BASE_URL;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http");
  return `${proto}://${host}`;
}

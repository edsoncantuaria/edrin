import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/http";
import { LANG_COOKIE } from "@/lib/locale";
import { saveInterfaceLocale } from "@/lib/service/auth";
import { isLocale } from "@/lib/types";

// Troca o idioma da interface (cookie e, com sessão, preferência da conta). Só redireciona para o próprio site.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const to = u.searchParams.get("to");
  const next = u.searchParams.get("next") ?? "/";
  const safe = /^\/(?![/\\])/.test(next) ? next : "/";
  // Location relativo: atrás de proxy, req.url traz o host interno e levaria o navegador para fora do domínio.
  const res = new NextResponse(null, { status: 307, headers: { Location: safe } });
  if (!isLocale(to)) return res;
  res.cookies.set(LANG_COOKIE, to, { path: "/", maxAge: 31536000, sameSite: "lax" });
  // A conta só muda em navegação iniciada no próprio site, nunca por link externo.
  const site = req.headers.get("sec-fetch-site");
  const session = !site || site === "same-origin" ? await getSession() : null;
  if (session) saveInterfaceLocale(getDb(), session.workspaceId, to);
  return res;
}

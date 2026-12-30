import { getDb } from "@/lib/db";
import { body, json, route } from "@/lib/http";
import { getTemplate } from "@/lib/service/library";
import { createProposal, listProposals } from "@/lib/service/proposals";
import { defaultCurrency, emptyData, isLocale } from "@/lib/types";

export const GET = route((_r, { session }) => json(listProposals(getDb(), session!.workspaceId)), { auth: true });

export const POST = route(async (req, { session }) => {
  const b = await body<{ templateId?: string; clientId?: string | null; lang?: unknown }>(req);
  const db = getDb();
  const ws = session!.workspaceId;
  const lang = isLocale(b.lang) ? b.lang : session!.locale;
  const base = b.templateId ? getTemplate(db, ws, b.templateId).data : emptyData(lang);
  // Idioma escolhido na criação; a moeda acompanha só enquanto era a padrão do modelo.
  const data = { ...base, lang, currency: base.currency === defaultCurrency(base.lang) ? defaultCurrency(lang) : base.currency };
  return json(createProposal(db, ws, { clientId: b.clientId ?? null, data, locale: session!.locale }), 201);
}, { auth: true });

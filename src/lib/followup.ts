import { formatMoney } from "./money";
import { dateFmt } from "./i18n";
import type { Locale } from "./types";

/** Mensagem sugerida para o dono copiar para o WhatsApp (editável na tela). */
export function followUpMessage(o: { locale: Locale; client: string; title: string; totalCents: number; currency?: string; expiresAt: string | null; link: string }): string {
  const money = formatMoney(o.totalCents, o.locale, o.currency);
  const until = dateFmt(o.locale, o.expiresAt);
  if (o.locale === "es") {
    return `¡Hola ${o.client}! ¿Pudiste revisar la propuesta "${o.title}" (${money})?${until ? ` Es válida hasta el ${until}.` : ""} Cualquier duda, solo avisa.\n${o.link}`;
  }
  if (o.locale === "en") {
    return `Hi ${o.client}! Just checking whether you had a chance to look at the proposal "${o.title}" (${money}).${until ? ` It is valid until ${until}.` : ""} Any questions, just say.\n${o.link}`;
  }
  return `Oi, ${o.client}! Passando para saber se deu para olhar a proposta "${o.title}" (${money}).${until ? ` Ela vale até ${until}.` : ""} Qualquer dúvida, é só falar.\n${o.link}`;
}

import { Ban, Check, Clock, Eye, PencilLine, Send, type IconType } from "@/components/Icon";
import type { Status } from "@/lib/status";
import { statusLabel } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

/** Ícone de cada estado: o rótulo e o ícone sempre andam juntos, a cor nunca é a única informação. */
const ICON: Record<Status, IconType> = {
  rascunho: PencilLine,
  enviada: Send,
  vista: Eye,
  aceita: Check,
  recusada: Ban,
  expirada: Clock,
};

export function StatusPill({ status, locale, count }: { status: Status; locale: Locale; count?: number }) {
  const Icon = ICON[status];
  return <span className={`pill pill-${status}`}><Icon aria-hidden="true" />{count === undefined ? null : <b className="num">{count}</b>}<span>{statusLabel(locale, status)}</span></span>;
}

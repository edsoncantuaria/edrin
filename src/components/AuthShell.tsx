import Link from "next/link";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Mark } from "./Logo";
import { tr } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { defaultCurrency, type Locale } from "@/lib/types";

const copy: Record<Locale, { title: string; issuer: string; client: string; total: string }> = {
  en: { title: "From proposal to signed agreement", issuer: "Proposal", client: "Client copy", total: "Total" },
  "pt-BR": { title: "Da proposta ao contrato assinado", issuer: "Proposta", client: "Via do cliente", total: "Total" },
  es: { title: "De la propuesta al acuerdo firmado", issuer: "Propuesta", client: "Copia del cliente", total: "Total" },
};

/** Telas de acesso: faixa lilás com a marca e uma miniatura das duas vias; formulário ao lado. */
export function AuthShell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const c = copy[locale];
  const total = formatMoney(480000, locale, defaultCurrency(locale));
  return (
    <main id="main" className="auth">
      <aside className="auth-side">
        <Link href="/" className="brand"><Mark />{tr(locale).appName}</Link>
        <p className="auth-title">{c.title}</p>
        <div className="auth-vias" aria-hidden="true">
          <div className="auth-via-white">
            <span>{c.issuer}</span>
            <i /><i /><i />
            <b className="num">{total}</b>
          </div>
          <div className="auth-via-copy">
            <span>{c.client}</span>
            <b className="num">{c.total} {total}</b>
          </div>
        </div>
      </aside>
      <div className="auth-form">
        <div className="auth-lang"><LanguageSwitcher locale={locale} label={tr(locale).interfaceLanguage} /></div>
        <div className="auth-card">{children}</div>
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { DemoGenerator } from "@/components/DemoGenerator";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Mark } from "@/components/Logo";
import { tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  const u = tu(await getLocale());
  return { title: u.demoTitle, description: u.demoLead };
}

/** Demonstração pública: gerar a proposta em PDF sem criar conta. */
export default async function DemoPage() {
  const locale = await getLocale();
  const t = tr(locale);
  const u = tu(locale);
  return (
    <div className="land">
      <div className="on-via">
        <div className="land-in">
          <header className="lnav">
            <Link href="/" className="brand"><Mark /><span>{t.appName}</span></Link>
            <div className="lnav-end">
              <LanguageSwitcher locale={locale} label={t.interfaceLanguage} />
              <Link className="btn btn-quiet" href="/entrar">{t.signIn}</Link>
              <Link className="btn btn-primary lnav-create" href="/criar-conta">{u.demoAccountCta}</Link>
            </div>
          </header>
        </div>
      </div>
      <main id="main" className="land-in stack" style={{ paddingBlock: 32 }}>
        <h1>{u.demoTitle}</h1>
        <p className="muted" style={{ maxWidth: "62ch" }}>{u.demoLead}</p>
        <p className="hint">{u.demoNote}</p>
        <DemoGenerator locale={locale} />
      </main>
    </div>
  );
}

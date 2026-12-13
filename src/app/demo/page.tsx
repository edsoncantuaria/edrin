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
    <div className="land-root">
      <div className="ed-in">
        <header className="lnav">
          <Link href="/" className="brand" style={{ margin: 0 }}><Mark />{t.appName}</Link>
          <span className="row" style={{ gap: 6 }}>
            <LanguageSwitcher locale={locale} label={t.interfaceLanguage} />
            <Link className="btn btn-ghost btn-sm" href="/entrar">{t.signIn}</Link>
            <Link className="btn btn-primary btn-sm lnav-cta" href="/criar-conta">{u.demoAccountCta}</Link>
          </span>
        </header>
        <main id="main" style={{ paddingBottom: 64 }}>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 44px)", letterSpacing: "-0.03em", margin: "24px 0 8px" }}>{u.demoTitle}</h1>
          <p style={{ maxWidth: "62ch", marginTop: 0, fontSize: 17, color: "var(--muted-foreground)" }}>{u.demoLead}</p>
          <p className="hint" style={{ marginBottom: 24 }}>{u.demoNote}</p>
          <DemoGenerator locale={locale} />
        </main>
      </div>
    </div>
  );
}

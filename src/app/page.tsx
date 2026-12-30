import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, FileSignature, Link2, Receipt } from "@/components/Icon";
import { getSession } from "@/lib/http";
import { getLocale } from "@/lib/locale";
import { landing } from "@/lib/landing";
import { tr } from "@/lib/i18n";
import { Mark } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { DuasVias } from "@/components/DuasVias";
import { Faq } from "@/components/Faq";
import { Reveal } from "@/components/Reveal";

/** Larguras das variantes WebP geradas por scripts/capture.mjs. */
const SHOTS = { editor: { widths: [720, 1440], w: 1440, h: 900 }, hoje: { widths: [640, 1000], w: 1000, h: 640 }, propostas: { widths: [640, 1000], w: 1000, h: 640 } } as const;
const STEP_ICONS = [CalendarDays, Link2, FileSignature, Receipt];

export async function generateMetadata(): Promise<Metadata> {
  const c = landing[await getLocale()];
  return { title: { absolute: c.metaTitle }, description: c.metaDescription, openGraph: { title: c.metaTitle, description: c.metaDescription, images: ["/og.png"], type: "website" } };
}

export default async function Landing() {
  const locale = await getLocale();
  const c = landing[locale];
  const t = tr(locale);
  const logged = !!(await getSession());
  const go = logged ? "/hoje" : "/criar-conta";
  const folder = locale === "pt-BR" ? "/landing" : `/landing/${locale}`;
  const shot = (name: keyof typeof SHOTS) => {
    const s = SHOTS[name];
    return (
      <figure className="shot">
        <picture>
          <source type="image/webp" srcSet={s.widths.map((w) => `${folder}/${name}-${w}.webp ${w}w`).join(", ")} sizes={name === "editor" ? "(max-width: 1200px) 100vw, 1200px" : "(max-width: 767px) 100vw, 600px"} />
          <img src={`${folder}/${name}.jpg`} alt={c.shots[name].alt} width={s.w} height={s.h} decoding="async" />
        </picture>
        <figcaption>{c.shots[name].caption}</figcaption>
      </figure>
    );
  };

  return (
    <div className="land">
      <div className="hero-band on-via">
        <div className="land-in">
          <header className="lnav">
            <Link href="/" className="brand"><Mark size={28} /><span>{t.appName}</span></Link>
            <nav aria-label={c.nav.sections}>
              <a href="#como">{c.nav.how}</a>
              <a href="#telas">{c.nav.screens}</a>
              <a href="#perguntas">{c.nav.faq}</a>
            </nav>
            <div className="lnav-end">
              <LanguageSwitcher locale={locale} label={t.interfaceLanguage} />
              {logged ? <Link className="btn" href="/hoje">{c.open}</Link> : (
                <>
                  <Link className="btn btn-quiet" href="/entrar">{t.signIn}</Link>
                  <Link className="btn lnav-create" href="/criar-conta">{c.cta}</Link>
                </>
              )}
            </div>
          </header>
        </div>
      </div>

      <main id="main">
        <div className="hero-band on-via">
          <div className="land-in hero">
            <div className="hero-text">
              <h1>{c.title}</h1>
              <p className="lead">{c.lead}</p>
              <div className="hero-actions">
                <Link className="btn btn-primary btn-lg" href={go}>{logged ? c.open : c.cta}</Link>
                <Link className="btn btn-lg" href="/demo">{c.ctaDemo}</Link>
              </div>
              <p className="hero-note">{c.note}</p>
            </div>
            <DuasVias locale={locale} />
          </div>
        </div>

        <Reveal id="como" className="land-in land-section" aria-labelledby="como-h">
          <h2 id="como-h">{c.how}</h2>
          <ol className="steps">
            {c.steps.map((s, i) => {
              const Icon = STEP_ICONS[i];
              return <li key={s.h}><Icon size={24} /><h3>{s.h}</h3><p>{s.p}</p></li>;
            })}
          </ol>
        </Reveal>

        <div className="land-surface">
          <Reveal id="telas" className="land-in land-section" aria-labelledby="telas-h">
            <h2 id="telas-h">{c.screens}</h2>
            {shot("editor")}
            <div className="shot-pair">{shot("hoje")}{shot("propostas")}</div>
            <p className="hint">{c.imgNote}</p>
          </Reveal>
        </div>

        <section id="para" className="land-in land-section fit" aria-labelledby="para-h">
          <div>
            <h2 id="para-h">{c.forTitle}</h2>
            {c.forP.map((p) => <p key={p}>{p}</p>)}
          </div>
          <div className="fit-not">
            <h2>{c.notTitle}</h2>
            <ul>{c.notItems.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        </section>

        <section id="perguntas" className="land-in land-section faq-split" aria-labelledby="faq-h">
          <h2 id="faq-h">{c.faqTitle}</h2>
          <Faq items={c.faq} />
        </section>
      </main>

      <div className="land-end">
        <div className="land-in">
          <section className="final">
            <div>
              <h2>{c.finalTitle}</h2>
              <p>{c.finalP}</p>
            </div>
            <Link className="btn btn-via btn-lg" href={go}>{logged ? c.open : c.cta}</Link>
          </section>
          <footer className="foot">
            <span className="brand"><Mark size={22} /><span>{t.appName}</span></span>
            <a href="https://edsondev.com.br">{c.made}</a>
          </footer>
        </div>
      </div>
    </div>
  );
}

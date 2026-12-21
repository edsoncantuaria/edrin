import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getSession } from "@/lib/http";
import { getLocale } from "@/lib/locale";
import { landing } from "@/lib/landing";
import { tr } from "@/lib/i18n";
import { Mark } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LandingFaq, LandingInteractive } from "@/components/LandingInteractive";

/** Variantes em WebP geradas a partir de public/landing/<nome>.jpg (ver scripts/capture.mjs). */
const WIDTHS: Record<string, [number, number]> = { editor: [640, 1028], hoje: [640, 1000], propostas: [640, 1000], link: [390, 780] };
function Shot({ img, alt, w, h, priority, sizes }: { img: string; alt: string; w: number; h: number; priority?: boolean; sizes: string }) {
  const base = img.replace(/\.jpg$/, "");
  const name = base.split("/").pop()!;
  const [a, b] = WIDTHS[name];
  return (
    <picture>
      <source type="image/webp" srcSet={`${base}-${a}.webp ${a}w, ${base}-${b}.webp ${b}w`} sizes={sizes} />
      <img src={img} alt={alt} width={w} height={h} {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} decoding="async" />
    </picture>
  );
}

export default async function Landing() {
  const locale = await getLocale();
  const c = landing[locale];
  const t = tr(locale);
  const logged = !!(await getSession());
  const go = logged ? "/hoje" : "/criar-conta";

  return (
    <div className="land-root on-field">
      <div className="ed-in">
        <header className="lnav">
          <Link href="/" className="brand" style={{ margin: 0 }}>
            <Mark size={28} tone="paper" />
            <span>{t.appName}</span>
          </Link>
          <nav aria-label={locale === "en" ? "Sections" : "Seções"}>
            <a href="#como">{t.landingNavHow}</a>
            <a href="#para">{t.landingNavFor}</a>
            <a href="#perguntas">{t.landingNavFaq}</a>
          </nav>
          <span className="row" style={{ gap: 8 }}>
            <LanguageSwitcher locale={locale} label={t.interfaceLanguage} />
            {logged ? (
              <Link className="btn btn-primary btn-sm" href="/hoje">{c.open}</Link>
            ) : (
              <>
                <Link className="btn btn-ghost btn-sm" href="/entrar">{t.signIn}</Link>
                <Link className="btn btn-primary btn-sm lnav-cta" href="/criar-conta">{c.cta}</Link>
              </>
            )}
          </span>
        </header>
      </div>

      <main id="main">
        <div className="ed-in">
          <section className="ed-hero">
            <span className="ed-kicker">{c.kicker}</span>
            <h1>{c.title}</h1>
            <p className="lead">{c.lead}</p>
            <div className="ed-actions">
              <Link className="btn btn-primary" href={go}>
                {logged ? c.open : c.cta}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="btn" href="/demo">{c.ctaDemo}</Link>
            </div>
            <p className="hint">{c.note}</p>

            <LandingInteractive locale={locale} />
          </section>
        </div>

        <div className="ed-in">
          <section id="como" className="ed-band" aria-labelledby="como-h">
            <h2 id="como-h" className="ed-h2">{c.how}</h2>
            <ol className="ed-log">
              {c.steps.map((s, i) => (
                <li key={s.h}>
                  <span className="ed-idx num" aria-hidden="true">0{i + 1}</span>
                  <div>
                    <h3>{s.h}</h3>
                    <p>{s.p}</p>
                  </div>
                  <div className={`shot${i === 1 ? " phone" : ""}`}>
                    <Shot img={s.img} alt={s.alt} w={s.w} h={s.h2} sizes={i === 1 ? "300px" : "(max-width: 900px) 100vw, 640px"} />
                  </div>
                </li>
              ))}
            </ol>
            <p className="hint" style={{ marginTop: 16 }}>{c.imgNote}</p>
          </section>
        </div>

        <div className="on-paper">
          <div className="ed-in">
            <section id="para" className="ed-band" aria-labelledby="para-h">
              <div className="ed-cols">
                <div>
                  <h2 id="para-h">{c.forTitle}</h2>
                  {c.forP.map((p) => <p key={p}>{p}</p>)}
                </div>
                <div>
                  <h2>{c.notTitle}</h2>
                  <ul className="ed-not">
                    {c.notItems.map((i) => <li key={i}>{i}</li>)}
                  </ul>
                </div>
              </div>
            </section>
            <section id="perguntas" className="ed-band" aria-labelledby="faq-h">
              <h2 id="faq-h" className="ed-h2" style={{ marginBottom: 24 }}>{c.faqTitle}</h2>
              <LandingFaq items={c.faq} />
            </section>
          </div>
        </div>

        <div className="ed-in">
          <section className="ed-final">
            <h2>{c.finalTitle}</h2>
            <p>{c.finalP}</p>
            <div className="ed-actions">
              <Link className="btn btn-primary" href={go}>
                {logged ? c.open : c.cta}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="btn" href="/demo">{c.ctaDemo}</Link>
            </div>
          </section>
        </div>
      </main>

      <div className="ed-in">
        <footer className="foot">
          <span className="row" style={{ gap: 8 }}>
            <Mark size={22} tone="paper" />
            <span>{t.appName}</span>
          </span>
          <a href="https://edsondev.com.br">{c.made}</a>
        </footer>
      </div>
    </div>
  );
}

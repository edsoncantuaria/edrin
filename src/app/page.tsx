import Link from "next/link";
import { getSession } from "@/lib/http";
import { getLocale } from "@/lib/locale";
import { landing } from "@/lib/landing";
import { tr } from "@/lib/i18n";
import { Mark } from "@/components/Logo";
import { Flag } from "@/components/Flag";

/** Troca [[trecho]] pela marca de revisão (filete vermelho). */
function Marked({ text }: { text: string }) {
  return <>{text.split(/\[\[(.+?)\]\]/).map((part, i) => (i % 2 ? <span key={i} className="rev">{part}</span> : part))}</>;
}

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
  const lang = (to: "pt-BR" | "en", label: string) => (
    <a
      href={`/api/lang?to=${to}`}
      className="btn btn-sm btn-ghost"
      hrefLang={to}
      lang={to}
      aria-label={label}
      title={label}
      aria-current={locale === to ? "true" : undefined}
      style={{ padding: "0 8px", border: locale === to ? "1px solid var(--field-muted)" : "1px solid transparent" }}
    >
      <Flag locale={to} />
    </a>
  );
  return (
    <div className="land-root on-field">
      <div className="ed-in">
        <header className="lnav">
          <Link href="/" className="brand" style={{ margin: 0 }}><Mark tone="paper" />{t.appName}</Link>
          <nav aria-label="Seções"><a href="#como">{t.landingNavHow}</a><a href="#para">{t.landingNavFor}</a><a href="#perguntas">{t.landingNavFaq}</a></nav>
          <span className="row" style={{ gap: 6 }}>
            <span className="row" role="group" aria-label={t.interfaceLanguage} style={{ gap: 4 }}>
              {lang("pt-BR", "Português (Brasil)")}
              {lang("en", "English (US)")}
            </span>
            {logged ? <Link className="btn btn-primary btn-sm" href="/hoje">{c.open}</Link> : <><Link className="btn btn-ghost btn-sm" href="/entrar">{t.signIn}</Link><Link className="btn btn-primary btn-sm lnav-cta" href="/criar-conta">{c.cta}</Link></>}
          </span>
        </header>
      </div>

      <main id="main">
        <div className="ed-in">
          <section className="ed-hero">
            <span className="ed-kicker">{c.kicker}</span>
            <h1><Marked text={c.title} /></h1>
            <p className="lead">{c.lead}</p>
            <div className="ed-actions">
              <Link className="btn btn-primary" href={go}>{logged ? c.open : c.cta}</Link>
              <a className="btn" href="#como">{c.ctaSecondary}</a>
            </div>
            <p className="hint">{c.note}</p>
            <div className="ed-sheet-wrap">
              <div className="ed-sheet">
                <div className="shot">
                  <Shot img={c.steps[0].img} alt={c.steps[0].alt} w={c.steps[0].w} h={c.steps[0].h2} priority sizes="(max-width: 900px) 100vw, 860px" />
                </div>
                <ul className="ed-margin" aria-label={c.how}>
                  {c.marks.map((m) => <li key={m.k}><b>{m.k}</b><span>{m.v}</span></li>)}
                </ul>
              </div>
            </div>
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
              <div><h2 id="para-h">{c.forTitle}</h2>{c.forP.map((p) => <p key={p}>{p}</p>)}</div>
              <div><h2>{c.notTitle}</h2><ul className="ed-not">{c.notItems.map((i) => <li key={i}>{i}</li>)}</ul></div>
            </div>
          </section>
          <section id="perguntas" className="ed-band" aria-labelledby="faq-h">
            <h2 id="faq-h" className="ed-h2" style={{ marginBottom: 24 }}>{c.faqTitle}</h2>
            <div className="faq">{c.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
          </section>
        </div>
      </div>

        <div className="ed-in">
          <section className="ed-final">
            <h2>{c.finalTitle}</h2>
            <p>{c.finalP}</p>
            <div className="ed-actions"><Link className="btn btn-primary" href={go}>{logged ? c.open : c.cta}</Link></div>
          </section>
        </div>
      </main>

      <div className="ed-in">
        <footer className="foot"><span className="row" style={{ gap: 8 }}><Mark size={22} tone="paper" />{t.appName}</span><a href="https://edsondev.com.br">{c.made}</a></footer>
      </div>
    </div>
  );
}

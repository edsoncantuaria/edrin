import Link from "next/link";
import { Mark } from "./Logo";
import { statusLabel, tr } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

const copy = {
  "pt-BR": {
    kicker: "Do rascunho ao aceite",
    title: "Cada proposta no seu lugar, do envio à resposta.",
    steps: [
      ["rascunho", "Você escreve com modelo e catálogo; o total é calculado."],
      ["enviada", "O cliente recebe um link. A versão enviada trava."],
      ["vista", "Você é avisado quando ele abre."],
      ["aceita", "Aceite com nome, documento e código por e-mail."],
    ],
    foot: "Seus dados ficam no seu servidor.",
  },
  en: {
    kicker: "From draft to acceptance",
    title: "Every proposal in its place, from sending to the answer.",
    steps: [
      ["rascunho", "You write from a template and catalog; the total is calculated."],
      ["enviada", "The client gets a link. The sent version locks."],
      ["vista", "You are notified when they open it."],
      ["aceita", "Acceptance with name, tax ID and an emailed code."],
    ],
    foot: "Your data stays on your server.",
  },
} as const;

/** Moldura das telas de entrada: formulário à esquerda, o ciclo real de uma proposta à direita (some no celular). */
export function AuthShell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const c = copy[locale];
  return (
    <main id="main" className="auth">
      <div className="auth-form">
        <Link href="/" className="brand" style={{ margin: 0 }}><Mark />{tr(locale).appName}</Link>
        <div className="auth-card">{children}</div>
      </div>
      <aside className="auth-side" aria-label={c.kicker}>
        <p className="auth-kicker">{c.kicker}</p>
        <p className="auth-title">{c.title}</p>
        <ol className="auth-flow">
          {c.steps.map(([st, text]) => (
            <li key={st}><b>{statusLabel(locale, st as "rascunho")}</b><span>{text}</span></li>
          ))}
        </ol>
        <p className="auth-foot">{c.foot}</p>
      </aside>
    </main>
  );
}

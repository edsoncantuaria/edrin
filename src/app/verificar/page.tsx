import { redirect } from "next/navigation";
import { Mark } from "@/components/Logo";
import { getLocale } from "@/lib/locale";
import { tx } from "@/lib/i18n-extra";

export const metadata = { title: "Verificar assinatura", robots: { index: false, follow: false } };

export default async function VerifyHome({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  if (code?.trim()) redirect(`/verificar/${encodeURIComponent(code.trim())}`);
  const x = tx(await getLocale());
  return (
    <main id="main" className="center">
      <div className="narrow stack" style={{ gap: 16 }}>
        <span className="row" style={{ gap: 8 }}><Mark size={28} /><b>Edrin</b></span>
        <h1>{x.ver_title}</h1>
        <p className="muted">{x.ver_intro}</p>
        <form className="stack" method="get" action="/verificar">
          <div className="f"><label htmlFor="code">{x.ver_code}</label><input id="code" name="code" className="in num" placeholder="XXXX-XXXX-XXXX" autoComplete="off" required maxLength={20} /></div>
          <div className="row"><button className="btn btn-primary">{x.ver_check}</button></div>
        </form>
      </div>
    </main>
  );
}

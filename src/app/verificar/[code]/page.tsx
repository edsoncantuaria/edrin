import { Acc } from "@/components/Acc";
import { Mark } from "@/components/Logo";
import { getDb } from "@/lib/db";
import { clientIp } from "@/lib/http";
import { dateFmt } from "@/lib/i18n";
import { tx } from "@/lib/i18n-extra";
import { getLocale } from "@/lib/locale";
import { hit } from "@/lib/ratelimit";
import { limits } from "@/lib/ratelimit";
import { verifyByCode } from "@/lib/service/signatures";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verificar assinatura", robots: { index: false, follow: false } };

export default async function Verify({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!hit(`verify:${await clientIp()}`, limits.publicLink(), 60_000)) notFound();
  const L = await getLocale();
  const x = tx(L);
  const r = verifyByCode(getDb(), decodeURIComponent(code));
  return (
    <main id="main" className="public" lang={L}>
      <span className="row" style={{ gap: 8 }}><Mark size={28} /><b>Edrin</b></span>
      <h1>{x.ver_title}</h1>
      {!r.found ? (
        <div className="banner" role="status">{x.ver_notFound}</div>
      ) : (
        <>
          <div className={`banner ${r.hashMatches && r.signatures.every((g) => g.sealValid) ? "ok" : ""}`} role="status">
            <b>{r.hashMatches && r.signatures.every((g) => g.sealValid) ? x.ver_ok : x.ver_bad}</b>
            {" · "}{r.complete ? x.ver_complete : x.ver_partial}
          </div>
          <section className="card stack">
            <h2>{x.ver_proposal} nº {r.proposalNumber} · v{r.version}</h2>
            <p><b>{r.title}</b></p>
            <p className="muted">{r.issuerName} → {r.clientName}</p>
            <p className="hint" style={{ overflowWrap: "anywhere" }}>{r.hashMatches ? x.ver_hashOk : x.ver_hashBad}<br />SHA-256: {r.docHash}</p>
          </section>
          <section className="card stack">
            <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {r.signatures.map((g) => (
                <li key={g.code} className="stack" style={{ gap: 2 }}>
                  <b>{g.role === "issuer" ? x.ver_role_issuer : x.ver_role_client}: {g.name}</b>
                  <span className="hint">{g.documentMasked} · {g.email}</span>
                  <span className="hint num">{x.ver_signedAt} {dateFmt(L, g.signedAt, true)} · IP {g.ip} · {g.method === "codigo_por_email" ? x.pdf_method_client : g.method === "conta_senha_e_autenticador" ? x.pdf_method_issuer_otp : x.pdf_method_issuer}</span>
                  <span className="hint">{g.sealValid ? x.ver_sealOk : x.ver_sealBad} · {x.ver_code}: {g.code}</span>
                </li>
              ))}
            </ul>
          </section>
          <p className="hint">{x.ver_scope}</p>
          <Acc id="ver-key" title={x.ver_key}>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 12, margin: 0 }}>{r.publicKeyPem}</pre>
          </Acc>
        </>
      )}
    </main>
  );
}

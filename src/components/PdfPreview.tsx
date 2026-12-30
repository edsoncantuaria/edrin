"use client";
import { useEffect, useRef, useState } from "react";
import { FileText } from "@/components/Icon";
import type { DocProps } from "@/lib/pdf/ProposalDocument";
import { dateFmt, tr } from "@/lib/i18n";
import { tu } from "@/lib/i18n-ui";
import { calculateData, formatMoney } from "@/lib/money";
import { defaultCurrency, type Locale } from "@/lib/types";

/** Gera o PDF no navegador com o mesmo componente do servidor e desenha as páginas (pdf.js) em canvas. */
export async function buildPdf(doc: DocProps): Promise<Blob> {
  const [{ pdf }, mod] = await Promise.all([import("@react-pdf/renderer"), import("@/lib/pdf/ProposalDocument")]);
  mod.registerFonts("/fonts");
  return pdf(<mod.ProposalDocument {...doc} />).toBlob();
}

export function PdfPreview({ doc, locale, onBlob }: { doc: DocProps; locale: Locale; onBlob?: (b: Blob, pages: number) => void }) {
  const t = tr(locale);
  const u = tu(locale);
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [pages, setPages] = useState(0);
  const run = useRef(0);
  const key = JSON.stringify(doc);

  useEffect(() => {
    if (!live) return;
    const my = ++run.current;
    const timer = setTimeout(async () => {
      setState("loading");
      try {
        const blob = await buildPdf(JSON.parse(key));
        if (my !== run.current) return;
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const loaded = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
        const frag = document.createDocumentFragment();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        for (let i = 1; i <= loaded.numPages; i++) {
          const page = await loaded.getPage(i);
          const viewport = page.getViewport({ scale: (560 * dpr) / page.getViewport({ scale: 1 }).width });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width; canvas.height = viewport.height;
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", t.pageOf(i, loaded.numPages));
          await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
          frag.appendChild(canvas);
          if (my !== run.current) return;
        }
        box.current?.replaceChildren(frag);
        setPages(loaded.numPages);
        setState("ready");
        onBlob?.(blob, loaded.numPages);
      } catch (e) {
        console.error(e);
        if (my === run.current) setState("error");
      }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, live]);

  const calc = calculateData(doc.data);
  const cur = doc.data.currency ?? defaultCurrency(doc.data.lang);
  const isInk = doc.data.palette === "tinta";
  const firmItems = doc.data.items.filter((i) => !i.optional).slice(0, 6);

  return (
    <div className="stage" aria-busy={state === "loading"}>
      <div className="row" style={{ width: "100%", maxWidth: 560, justifyContent: "space-between", alignItems: "center" }}>
        <div className="hint" aria-live="polite">
          {!live ? u.pdfPreviewFast : state === "loading" ? t.previewLoading : state === "error" ? t.previewError : t.pagesCount(pages)}
        </div>
        {!live && (
          <button type="button" className="btn btn-sm" data-testid="load-pdf-preview" onClick={() => { setState("loading"); setLive(true); }}>
            <FileText aria-hidden="true" />{u.pdfPreviewLoad}
          </button>
        )}
      </div>

      {!live ? (
        <div
          className="card stack"
          style={{
            width: "100%",
            maxWidth: 560,
            padding: 24,
            gap: 16,
            background: isInk ? "var(--field)" : "var(--superficie)",
            color: isInk ? "var(--field-foreground)" : "var(--tinta)",
            border: "1px solid var(--fio)",
          }}
        >
          <div className="row" style={{ justifyContent: "space-between", opacity: 0.75, fontSize: 12 }}>
            <span>{doc.issuerName}</span>
            <span className="num">#{doc.number} · v{doc.version}</span>
          </div>
          <div className="stack" style={{ gap: 4 }}>
            <strong style={{ fontSize: 22, letterSpacing: "-0.02em" }}>{doc.data.title || t.newProposal}</strong>
            <span style={{ opacity: 0.8, fontSize: 13 }}>{doc.clientName || t.noClient}{doc.clientCompany ? ` · ${doc.clientCompany}` : ""}</span>
          </div>
          <div className="row" style={{ justifyContent: "space-between", padding: "12px 14px", borderRadius: "var(--r-controle)", background: isInk ? "rgba(255,255,255,0.08)" : "var(--superficie-sutil)" }}>
            <div className="stack" style={{ gap: 2 }}>
              <span style={{ fontSize: 11, opacity: 0.75 }}>{t.totalLabel}</span>
              <b className="num" style={{ fontSize: 22, color: isInk ? "var(--field-accent)" : "inherit" }}>{formatMoney(calc.totalCents, doc.data.lang, cur)}</b>
            </div>
            {doc.expiresAt && (
              <div className="stack" style={{ gap: 2, textAlign: "right" }}>
                <span style={{ fontSize: 11, opacity: 0.75 }}>{t.valid}</span>
                <b className="num" style={{ fontSize: 14 }}>{dateFmt(doc.data.lang, doc.expiresAt)}</b>
              </div>
            )}
          </div>
          {firmItems.length > 0 && (
            <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0, gap: 6, fontSize: 13 }}>
              {firmItems.map((it, i) => (
                <li key={i} className="row" style={{ justifyContent: "space-between", borderBottom: "1px solid currentColor", borderColor: isInk ? "rgba(255,255,255,0.14)" : "var(--fio)", paddingBottom: 6 }}>
                  <span>{it.name || "—"}</span>
                  <span className="num">{formatMoney(calc.lines[doc.data.items.indexOf(it)]?.totalCents ?? 0, doc.data.lang, cur)}</span>
                </li>
              ))}
            </ul>
          )}
          <p style={{ margin: 0, fontSize: 12, opacity: 0.7 }}>{u.pdfPreviewHint}</p>
        </div>
      ) : (
        <>
          <div ref={box} className="pages" data-testid="pdf-pages" tabIndex={0} role="region" aria-label={t.preview} />
          {state === "loading" && !pages && <div className="skel" style={{ width: "100%", maxWidth: 560, aspectRatio: "210 / 297" }} />}
        </>
      )}
    </div>
  );
}

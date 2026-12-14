import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { resolve } from "node:path";
import { ProposalDocument, registerFonts, type DocProps } from "@/lib/pdf/ProposalDocument";
import { emptyData, type StoredData } from "@/lib/types";

registerFonts(resolve(process.cwd(), "public/fonts"));

async function pages(buf: Buffer) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: false }).promise;
  const texts: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    texts.push(c.items.map((it) => ("str" in it ? it.str : "")).join(" "));
  }
  return { n: doc.numPages, texts };
}

const mk = (n: number, over: Partial<StoredData> = {}, props: Partial<DocProps> = {}): DocProps => ({
  data: {
    ...emptyData("pt-BR"),
    title: "Site e cardápio digital",
    scope: "Design e desenvolvimento de um site.\n\nCom uma rodada de revisão.",
    items: Array.from({ length: n }, (_, i) => ({ name: `Entrega número ${i + 1} com ç ã é`, description: "descrição do item", unit: "un", group: "", optional: false, qtyH: 100 * (i + 1), priceCents: 12345 + i })),
    discount: { type: "pct", bp: 500 },
    installments: 3,
    terms: "50% para começar.",
    ...over,
  },
  number: 7, version: 2, clientName: "Ateliê Horizonte", issuerName: "Estúdio Teste", expiresAt: "2026-12-18T12:00:00.000Z", ...props,
});

describe("PDF da proposta", () => {
  it("1 item: capa + 1 página, com texto extraível e acentos", async () => {
    const buf = await renderToBuffer(<ProposalDocument {...mk(1)} />);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    const r = await pages(buf);
    expect(r.n).toBe(2);
    expect(r.texts[0]).toContain("Site e cardápio digital");
    expect(r.texts[0]).toContain("Ateliê Horizonte");
    expect(r.texts[1]).toContain("Entrega número 1 com ç ã é");
    expect(r.texts[1]).toContain("R$");
    expect(r.texts[1], "rodapé fixo").toContain("Estúdio Teste");
    expect(r.texts[1]).toMatch(/2 \/ 2/);
  });

  it("12 e 60 itens: nenhum item some e a tabela quebra em várias páginas", async () => {
    for (const n of [12, 60]) {
      const r = await pages(await renderToBuffer(<ProposalDocument {...mk(n)} />));
      const all = r.texts.join(" ");
      for (let i = 1; i <= n; i++) expect(all, `item ${i}/${n}`).toContain(`Entrega número ${i} com`);
      if (n === 60) expect(r.n).toBeGreaterThan(3);
    }
  });

  const sig = (role: "issuer" | "client", name: string, code: string) => ({ role, code, name, document: role === "issuer" ? "52998224725" : "11144477735", documentMasked: "", email: "ma***@x.test", method: role === "issuer" ? "conta_e_senha" : "codigo_por_email", signedAt: "2026-12-05T15:00:00.000Z", ip: "203.0.113.9", docHash: "a".repeat(64) });

  it("inglês, paleta tinta e registro de assinaturas", async () => {
    const props = mk(2, { lang: "en", palette: "tinta" }, { signatures: [sig("issuer", "Estúdio Teste Ltda", "AAAA-BBBB-CCCC"), sig("client", "Maria Souza", "DDDD-EEEE-FFFF")], verifyBase: "https://edrin.test" });
    const r = await pages(await renderToBuffer(<ProposalDocument {...props} />));
    const all = r.texts.join(" ");
    expect(all).toContain("Commercial proposal");
    expect(all).toContain("Signature record");
    expect(all).toContain("Maria Souza");
    expect(all).toContain("DDDD-EEEE-FFFF");
    expect(all).toContain("https://edrin.test/verificar/DDDD-EEEE-FFFF");
    expect(all).toContain("a".repeat(64));
    expect(all).toContain("$");
  });

  it("proposta completa: todas as seções, grupos, opcionais fora do total e cláusula de assinatura", async () => {
    const props = mk(2, {
      context: "A loja vende só por mensagem.", objectives: "Vender online\nReduzir pedidos perdidos", approach: "Entregas quinzenais com demonstração.",
      deliverables: "Loja publicada\nPainel de pedidos", outOfScope: "Conteúdo fotográfico", assumptions: "Cliente envia as fotos até o dia 5",
      phases: [{ name: "Descoberta", duration: "1 semana", description: "Entrevistas e mapa do site" }],
      paymentNote: "Pix: chave de teste", clauses: [{ title: "Propriedade intelectual", body: "Após a quitação, os direitos passam ao cliente." }],
      nextSteps: "Assinar a proposta\nPagar a entrada", showAbout: true,
      items: [
        { name: "Design", description: "", unit: "", group: "Fase 1", optional: false, qtyH: 100, priceCents: 100000 },
        { name: "Manutenção mensal", description: "", unit: "", group: "", optional: true, qtyH: 100, priceCents: 50000 },
      ],
      discount: { type: "none" }, installments: 1,
    }, { issuerProfile: { legalName: "Estúdio Teste Ltda", document: "52998224725", phone: "", website: "estudio.test", address: "", about: "Estúdio pequeno, foco em lojas.", paymentInfo: "" } });
    const r = await pages(await renderToBuffer(<ProposalDocument {...props} />));
    const all = r.texts.join(" ");
    for (const piece of ["A loja vende só por mensagem", "Reduzir pedidos perdidos", "Entregas quinzenais", "Painel de pedidos", "Fora do escopo", "Conteúdo fotográfico", "Premissas e dependências", "Descoberta", "1 semana", "Fase 1", "Itens opcionais", "Manutenção mensal", "Pix: chave de teste", "Propriedade intelectual", "Pagar a entrada", "Sobre Estúdio Teste Ltda", "Estúdio pequeno", "Assinatura eletrônica", "Lei nº 14.063/2020", "529.982.247-25"]) expect(all, piece).toContain(piece);
    expect(r.texts[0], "total da capa não inclui o opcional").toContain("R$ 1.000,00");
    expect(r.texts[0]).not.toContain("1.500,00");
  });

  it("embute a fonte (não depende da fonte do leitor)", async () => {
    const buf = await renderToBuffer(<ProposalDocument {...mk(1)} />);
    expect(buf.toString("latin1")).toMatch(/\/FontFile\d?\b|\/FontFile2|\/FontFile3/);
  });

  it("demonstração pública: avisa que não é contrato assinado e não promete link de assinatura", async () => {
    const r = await pages(await renderToBuffer(<ProposalDocument {...mk(1, {}, { demo: true })} />));
    const all = r.texts.join(" ");
    expect(all).toContain("Proposta de demonstração");
    expect(all).toContain("Não é um contrato assinado");
    expect(all).not.toContain("Registro de assinaturas");
    expect(all).not.toContain("Aguardando assinatura pelo link");
  });
});

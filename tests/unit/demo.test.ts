import { describe, expect, it } from "vitest";
import { demoDoc, demoFileName, demoProblems, exampleDemo, pushRecent } from "@/lib/demo";
import { calculateData } from "@/lib/money";

describe("gerador público de demonstração", () => {
  it("exemplo fictício válido: Ateliê Horizonte, site + cardápio, metade na entrada e parcelas", () => {
    const s = exampleDemo("pt-BR");
    expect(s.clientCompany).toBe("Ateliê Horizonte");
    expect(s.data.title).toContain("cardápio");
    expect(demoProblems(s)).toEqual([]);
    expect(calculateData(s.data).totalCents).toBe(330000);
    expect(s.data.entry).toEqual({ type: "pct", bp: 5000 });
    expect(s.data.installments).toBe(3);
  });

  it("exemplo em inglês usa dólar e continua válido", () => {
    const s = exampleDemo("en");
    expect(s.data.lang).toBe("en");
    expect(s.data.currency).toBe("USD");
    expect(demoProblems(s)).toEqual([]);
  });

  it("aponta o que falta antes de baixar", () => {
    const s = exampleDemo("pt-BR");
    s.issuerName = " "; s.clientName = ""; s.clientCompany = ""; s.data.title = "";
    s.data.items = [{ name: "", description: "", unit: "", group: "", optional: false, qtyH: 0, priceCents: 0 }];
    expect(demoProblems(s)).toEqual(["issuer", "client", "title", "itemName", "itemPrice"]);
    s.data.items = [];
    expect(demoProblems(s)).toContain("items");
  });

  it("documento do PDF: validade a partir de hoje e cliente da empresa quando não há nome", () => {
    const s = exampleDemo("pt-BR");
    s.clientName = "";
    const doc = demoDoc(s, new Date("2026-12-13T12:00:00.000Z"));
    expect(doc.clientName).toBe("Ateliê Horizonte");
    expect(doc.clientCompany).toBe("");
    expect(doc.expiresAt).toBe("2026-12-28T12:00:00.000Z");
    expect(doc.number).toBe(1);
    expect(doc.demo).toBe(true);
  });

  it("recentes da sessão: no máximo 5, sem repetir a mesma proposta", () => {
    let list = pushRecent([], { at: "1", state: exampleDemo("pt-BR") });
    list = pushRecent(list, { at: "2", state: exampleDemo("pt-BR") });
    expect(list).toHaveLength(1);
    expect(list[0].at).toBe("2");
    for (let i = 0; i < 6; i++) {
      const s = exampleDemo("pt-BR"); s.data.title = `Proposta ${i}`;
      list = pushRecent(list, { at: String(i), state: s });
    }
    expect(list).toHaveLength(5);
    expect(list[0].state.data.title).toBe("Proposta 5");
  });

  it("nome do arquivo vem do título", () => {
    expect(demoFileName(exampleDemo("pt-BR"))).toBe("site-e-cardápio-digital.pdf");
  });
});

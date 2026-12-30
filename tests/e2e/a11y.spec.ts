import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addClientInEditor, confirmAccess, newProposalFromTemplate, setPortuguese, sendAndGetLink, signup, waitPreview } from "./helpers";

test.skip(({ viewport }) => (viewport?.width ?? 0) < 1000, "a11y roda no desktop; o mobile é coberto pelo visual e pelo Lighthouse");

async function check(page: Page, name: string) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${name}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.html.slice(0, 120)}`), `axe em ${name}`).toEqual([]);
}

test("axe: nenhuma violação séria ou crítica nas telas principais", async ({ page, browser }) => {
  await setPortuguese(page);
  for (const [path, name] of [["/", "landing"], ["/entrar", "entrar"], ["/criar-conta", "criar-conta"]] as const) {
    await page.goto(path);
    await check(page, name);
  }
  await signup(page);
  await check(page, "hoje-vazio");
  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Cliente A11y", "a11y@cliente.test");
  await waitPreview(page);
  await check(page, "editor");
  const link = await sendAndGetLink(page);
  await check(page, "proposta-enviada");
  for (const [path, name] of [["/hoje", "hoje"], ["/propostas", "propostas"], ["/clientes", "clientes"], ["/catalogo", "catalogo"], ["/modelos", "modelos"], ["/resultados", "resultados"], ["/conta", "conta"], ["/propostas/nova", "nova-proposta"]] as const) {
    await page.goto(path);
    await check(page, name);
  }
  const ctx = await browser.newContext();
  const cp = await ctx.newPage();
  await cp.goto(link);
  await check(cp, "link-publico-bloqueado");
  await confirmAccess(cp);
  await check(cp, "link-publico");
  await ctx.close();
});

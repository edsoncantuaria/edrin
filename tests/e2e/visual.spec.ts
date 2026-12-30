import { expect, test, type Page } from "@playwright/test";
import { addClientInEditor, confirmAccess, newProposalFromTemplate, setPortuguese, sendAndGetLink, signup, waitPreview, waitSaved } from "./helpers";

// Regressão visual em 1440 e 390 (um projeto do Playwright para cada). Os baselines ficam em tests/e2e/__screenshots__.
// Datas e ids variam entre execuções, então as áreas dinâmicas são mascaradas.
const mask = (page: Page) => [page.locator("time"), page.locator(".hint.num"), page.locator("[data-testid=public-link]"), page.locator(".cover .facts"), page.locator(".timeline .num"), page.locator(".hint").filter({ hasText: /#\d|http|[0-9a-f]{64}/ })];

test("visual: páginas públicas", async ({ page }) => {
  await setPortuguese(page);
  for (const [path, name] of [["/", "landing"], ["/entrar", "entrar"], ["/criar-conta", "criar-conta"]] as const) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  }
});

test("visual: app e link do cliente", async ({ page, browser }) => {
  await signup(page, undefined, "Estúdio Exemplo");
  const shot = async (name: string) => { await page.evaluate(() => document.fonts.ready); await expect(page).toHaveScreenshot(`${name}.png`, { mask: mask(page), fullPage: true }); };
  await shot("hoje-vazio");
  await page.goto("/propostas"); await shot("propostas-vazio");
  await page.goto("/clientes"); await shot("clientes-vazio");
  await page.goto("/catalogo"); await shot("catalogo");
  await page.goto("/modelos"); await shot("modelos");
  await page.goto("/resultados"); await shot("resultados-vazio");
  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Ateliê Horizonte", "cliente@atelie.test");
  await waitPreview(page);
  await waitSaved(page);
  await page.waitForTimeout(500);
  await expect(page).toHaveScreenshot("editor.png", { mask: [page.getByTestId("save-state"), ...mask(page)] });
  const link = await sendAndGetLink(page);
  await page.goto("/hoje"); await shot("hoje-com-proposta");
  const ctx = await browser.newContext({ viewport: page.viewportSize()!, deviceScaleFactor: 2, isMobile: (page.viewportSize()?.width ?? 0) < 600, userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome/130 Safari/537.36" });
  const cp = await ctx.newPage();
  await cp.goto(link);
  await confirmAccess(cp);
  await cp.evaluate(() => document.fonts.ready);
  await expect(cp).toHaveScreenshot("link-publico.png", { fullPage: true, mask: [cp.locator(".cover .facts"), cp.locator(".hint"), cp.locator("header.cover + *")].slice(0, 2) });
  await ctx.close();
});

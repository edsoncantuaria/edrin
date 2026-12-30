import { expect, test, type Page } from "@playwright/test";
import { confirmAccess, lastAccessCode, newProposalFromTemplate, addClientInEditor, sendAndGetLink, signup, waitSaved } from "./helpers";

test.skip(({ viewport }) => (viewport?.width ?? 0) < 1000, "os fluxos variam a própria largura; rodam uma vez");

const LANGS = [["en", "en"], ["pt-BR", "pt-BR"], ["es", "es"]] as const;
const WIDTHS = [390, 768, 1024, 1280, 1440];

async function setLang(page: Page, value: string) {
  await page.goto("/entrar");
  await page.context().addCookies([{ name: "edrin_lang", value, url: page.url() }]);
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
async function noOverflow(page: Page, paths: string[], lang: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await page.goto(path);
      expect(await overflow(page), `${lang} ${width}px ${path}`).toBeLessThanOrEqual(0);
    }
  }
}

test("21. idioma: inglês por padrão e escolha explícita em pt-BR e espanhol", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en"); // navegador em pt-BR não muda o padrão
  const titles = new Set<string>();
  for (const [value, lang] of LANGS) {
    await setLang(page, value);
    for (const path of ["/", "/entrar", "/criar-conta", "/demo"]) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
    }
    await page.goto("/");
    titles.add((await page.locator("h1").innerText()).trim());
  }
  expect(titles.size).toBe(3);
  const redirect = await page.request.get("/api/lang?to=es&next=/entrar", { maxRedirects: 0 });
  expect(redirect.headers().location).toBe("/entrar");
  const outside = await page.request.get("/api/lang?to=es&next=//evil.example", { maxRedirects: 0 });
  expect(outside.headers().location).toBe("/");
});

test("22. sem rolagem horizontal nas telas públicas e do app, nos três idiomas", async ({ page }) => {
  test.setTimeout(240_000);
  for (const [value] of LANGS) {
    await setLang(page, value);
    await noOverflow(page, ["/", "/entrar", "/criar-conta", "/demo"], value);
  }
  await page.context().clearCookies();
  await page.setViewportSize({ width: 1440, height: 900 });
  await signup(page);
  const id = await newProposalFromTemplate(page);
  await addClientInEditor(page, "Cliente com Nome Bastante Longo", "um-endereco-bem-comprido@empresa-ficticia.test");
  await waitSaved(page);
  await sendAndGetLink(page);
  const paths = ["/hoje", "/propostas", "/propostas/nova", `/propostas/${id}`, "/resultados?aba=relatorio", "/clientes", "/catalogo", "/modelos", "/resultados", "/conta"];
  await noOverflow(page, paths, "pt-BR");
  for (const value of ["en", "es"]) {
    await page.request.get(`/api/lang?to=${value}&next=/hoje`, { headers: { "Sec-Fetch-Site": "same-origin" } });
    await page.goto("/hoje");
    await expect(page.locator("html")).toHaveAttribute("lang", value);
    await noOverflow(page, paths, value);
  }
});

test("23. seleção vazia: cria o cliente ali mesmo, seleciona e preserva o formulário", async ({ page }) => {
  await signup(page);
  await page.goto("/propostas/nova");
  await page.locator("#lg").click();
  await page.getByRole("option", { name: "Español" }).click();
  await page.locator("#cl").click();
  await page.getByRole("option", { name: "+ Novo cliente" }).click();
  const dialog = page.getByRole("dialog");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#cl")).toBeFocused(); // Esc devolve o foco à origem
  await page.locator("#cl").click();
  await page.getByRole("option", { name: "+ Novo cliente" }).click();
  await dialog.locator("#n-new").fill("Cliente Criado Aqui");
  await dialog.locator("#e-new").fill("aqui@cliente.test");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#cl")).toContainText("Cliente Criado Aqui");
  await expect(page.locator("#lg")).toContainText("Español");
  await page.getByRole("button", { name: "Criar proposta" }).click();
  await page.waitForURL(/\/propostas\/[0-9a-f-]{36}$/);
  await expect(page.locator("#client")).toContainText("Cliente Criado Aqui");
});

test("24. link protegido: nada antes do código, revogação e permissões das rotas de acesso", async ({ page, browser, baseURL }) => {
  await signup(page);
  const id = await newProposalFromTemplate(page);
  await addClientInEditor(page, "Cliente Sigilo", "sigilo@cliente.test");
  await waitSaved(page);
  const link = await sendAndGetLink(page);
  const token = link.split("/p/")[1];
  const origin = { Origin: baseURL! };

  const ctx = await browser.newContext({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome/130 Safari/537.36" });
  const client = await ctx.newPage();
  await setLang(client, "pt-BR");
  await client.goto(link);
  const before = await client.content();
  expect(before).not.toContain("Projeto de site");
  expect(before).not.toContain("sigilo@cliente.test");

  // sem sessão e sem código: leitura e ações recusadas; link inexistente não revela nada
  expect((await client.request.get(`/api/p/${token}/charges/x/pdf`)).status()).toBe(401);
  expect((await client.request.post(`/api/p/${token}/comment`, { data: { author: "A", body: "oi" }, headers: origin })).status()).toBe(401);
  expect((await client.request.post(`/api/p/${"x".repeat(22)}/access`, { headers: origin })).status()).toBe(404);
  expect((await client.request.post(`/api/p/${token}/access`, { headers: { Origin: "https://evil.example" } })).status()).toBe(403);

  // outra conta não ganha leitura nem ação pelo fato de estar logada
  const otherCtx = await browser.newContext();
  const other = await otherCtx.newPage();
  await signup(other);
  expect((await other.request.get(`/api/p/${token}/charges/x/pdf`)).status()).toBe(401);
  await otherCtx.close();

  // código errado não abre; o certo abre
  await client.getByRole("button", { name: "Enviar código" }).click();
  await expect(client.locator("#access-code")).toBeVisible();
  const wrong = lastAccessCode() === "000000" ? "111111" : "000000";
  await client.locator("#access-code").fill(wrong);
  await client.getByRole("button", { name: "Abrir proposta" }).click();
  await expect(client.locator("p.err[role=alert]")).toBeVisible();
  await client.reload();
  await confirmAccess(client);
  await expect(client.getByRole("heading", { name: "Projeto de site", level: 1 })).toBeVisible();
  for (const width of WIDTHS) {
    await client.setViewportSize({ width, height: 900 });
    expect(await overflow(client), `link público ${width}px`).toBeLessThanOrEqual(0);
  }

  // revogado: o acesso já concedido deixa de valer
  expect((await page.request.post(`/api/proposals/${id}/revoke`, { headers: origin })).ok()).toBe(true);
  await client.reload();
  await expect(client.getByRole("heading", { name: "Link indisponível" })).toBeVisible();
  await ctx.close();
});

test("25. movimento reduzido: a landing nasce no estado final", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".reveal")).toHaveCount(0);
  await expect(page.locator("#como h2")).toBeVisible();
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getTiming().duration ?? 0) > 1).length);
  expect(running).toBe(0);
});

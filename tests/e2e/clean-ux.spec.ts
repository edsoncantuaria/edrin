import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { addClientInEditor, newProposalFromTemplate, sendAndGetLink, signup, waitSaved } from "./helpers";

test.skip(({ viewport }) => (viewport?.width ?? 0) < 1000, "fluxos clean UX rodam no desktop");

test("16. clean UX: Hoje como caixa de decisões, faixa de exceções clicável e atividade recolhível", async ({ page }) => {
  await signup(page);
  const draftId = await newProposalFromTemplate(page);
  await addClientInEditor(page, "Oficina Norte", "norte@oficina.test");
  await waitSaved(page);
  await sendAndGetLink(page);

  // Cria também um rascunho para aparecer na faixa de exceções
  await newProposalFromTemplate(page);
  await page.goto("/hoje");

  // CTA principal verbo+objeto único no cabeçalho
  await expect(page.locator(".page-head").getByRole("link", { name: "Criar proposta" })).toBeVisible();
  // Sem atalhos decorativos
  await expect(page.getByText("Atalhos rápidos")).toHaveCount(0);
  // Caixa de decisões do dia visível
  await expect(page.getByRole("heading", { name: "Caixa de decisões do dia" })).toBeVisible();

  // Atividade recente começa recolhida e abre sob demanda
  const feed = page.locator("section#atividade");
  await expect(feed).toBeVisible();
  await expect(feed).toHaveAttribute("data-open", "false");
  await feed.locator("button.acc-head").click();
  await expect(feed).toHaveAttribute("data-open", "true");

  // Faixa única de exceções clicáveis filtra /propostas
  const strip = page.locator("nav.exc-strip");
  await expect(strip).toBeVisible();
  await strip.getByRole("link", { name: /Rascunhos/ }).click();
  await expect(page).toHaveURL(/\/propostas\?status=rascunho/);

  // Chip removível de filtro ativo
  const chip = page.locator(".chips .chip").first();
  await expect(chip).toContainText("Rascunho");
  await chip.click();
  await expect(page).toHaveURL(/\/propostas$/);

  // Combobox próprio de status filtra a lista
  await page.locator("#status-filter").click();
  await page.getByRole("option", { name: /Enviada/ }).click();
  await expect(page).toHaveURL(/\/propostas\?status=enviada/);
  await expect(page.locator(".tbl tbody tr")).toHaveCount(1);

  // Limpa filtro, abre menu de linha do rascunho e exclui com ConfirmDialog + Toast acionável
  await page.locator(".chips .chip").first().click();
  await expect(page).toHaveURL(/\/propostas$/);
  await page.locator(".tbl tbody tr").first().getByRole("button", { name: /Mais ações/ }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
  await expect(page.locator(".toast")).toContainText("Proposta excluída.");
  void draftId;
});

test("17. clean UX: Clientes e Catálogo com modal, menu secundário e toast acionável", async ({ page }) => {
  await signup(page);

  // Clientes: criar em modal + toast + menu secundário de importação
  await page.goto("/clientes");
  await page.locator(".page-head").getByRole("button", { name: "Mais ações" }).click();
  await expect(page.getByRole("menuitem", { name: "Importar CSV" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.locator(".page-head").getByRole("button", { name: "Adicionar cliente" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg).toBeVisible();
  await dlg.locator("#n-new").fill("Estúdio Claro");
  await dlg.locator("#e-new").fill("claro@estudio.test");
  await dlg.getByRole("button", { name: "Salvar" }).click();
  await expect(dlg).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("Cliente salvo.");
  await expect(page.getByText("Estúdio Claro")).toBeVisible();

  // Menu de linha abre edição no modal
  await page.locator(".tbl tbody tr", { hasText: "Estúdio Claro" }).getByRole("button", { name: /Mais ações/ }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  await expect(page.getByRole("dialog")).toContainText("Editar cliente");
  await page.keyboard.press("Escape");

  // Catálogo: criar em modal + toast
  await page.goto("/catalogo");
  await page.locator(".page-head").getByRole("button", { name: "Adicionar item" }).click();
  const catDlg = page.getByRole("dialog");
  await expect(catDlg).toBeVisible();
  await catDlg.locator("#n-new").fill("Auditoria UX");
  await catDlg.locator("#p-new").fill("1200,00");
  await catDlg.getByRole("button", { name: "Salvar" }).click();
  await expect(catDlg).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("Item salvo.");
  await expect(page.getByText("Auditoria UX")).toBeVisible();
});

test("18. clean UX: acessibilidade (axe) sem violações nas telas alteradas", async ({ page }) => {
  await signup(page);
  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Estúdio Axe", "axe@estudio.test");
  await waitSaved(page);
  await sendAndGetLink(page);

  for (const path of ["/hoje", "/propostas", "/clientes", "/catalogo", "/modelos", "/resultados"]) {
    await page.goto(path);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${path}: ${v.id} (${v.nodes.length})`), `axe em ${path}`).toEqual([]);
  }
});

test("19. clean UX: editor com uma seção aberta por vez e menu de envio", async ({ page }) => {
  await signup(page);
  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Oficina Menu", "menu@oficina.test");
  await waitSaved(page);

  // Uma seção aberta por vez: abrir Valores fecha a anterior
  await expect.poll(async () => page.locator("section.acc[data-open='true']").count()).toBe(1);
  await page.locator("section#s-it > button.acc-head").click();
  await expect(page.locator("section#s-it")).toHaveAttribute("data-open", "true");
  await expect.poll(async () => page.locator("section.acc[data-open='true']").count()).toBe(1);

  // Depois de enviar, Link abre sozinho; o menu ... navega para Versões
  await sendAndGetLink(page);
  await expect(page.locator("section#s-link")).toHaveAttribute("data-open", "true");
  await page.locator(".page-head").getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Versões" }).click();
  await expect(page.locator("section#s-ver")).toHaveAttribute("data-open", "true");
  await expect.poll(async () => page.locator("section.acc[data-open='true']").count()).toBe(1);
});

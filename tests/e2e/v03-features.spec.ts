import { expect, test } from "@playwright/test";
import { buildValidDigitableLine } from "@/lib/boleto";
import { addClientInEditor, asClient, newProposalFromTemplate, PASSWORD, sendAndGetLink, signAsClient, signup, tinyPng, waitSaved } from "./helpers";

test.skip(({ viewport }) => (viewport?.width ?? 0) < 1000, "jornadas rodam no desktop");

test("15. v0.3: cobrança por boleto manual, notificações, resposta a comentário e busca global", async ({ page, browser }) => {
  await signup(page);
  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Clínica Vida", "clinica@vida.test");
  await waitSaved(page);

  const link = await sendAndGetLink(page);

  // Enviar por e-mail (driver de log em teste)
  await page.getByRole("button", { name: "Enviar por e-mail" }).click();
  await expect(page.getByText(/E-mail enviado para clinica@vida\.test/)).toBeVisible();

  // Cliente abre, comenta e assina
  const { page: cli, ctx } = await asClient(browser, link);
  await cli.locator("#ca").fill("Marina Silva");
  await cli.getByLabel("Seu comentário").fill("Podemos confirmar o vencimento do boleto?");
  await cli.getByRole("button", { name: "Enviar comentário" }).click();
  await expect(cli.getByText("Comentário enviado.")).toBeVisible();

  await signAsClient(cli, "Marina Silva");
  await expect(cli.getByText(/Aceita por Marina Silva/)).toBeVisible();

  // Emissor recarrega proposta: vê cobranças por boleto e aviso honesto do modo manual
  await page.reload();
  await expect(page.getByRole("heading", { name: "Cobranças por boleto" })).toBeVisible();
  await expect(page.getByText(/não existe consulta pública/i)).toBeVisible();

  // Cola linha digitável válida (47 dígitos) na primeira parcela
  const line = buildValidDigitableLine({ bankCode: "341", dueDate: "2026-12-20", amountCents: 300000 });
  await page.getByRole("button", { name: "Salvar boleto" }).first().click();
  await page.getByLabel("Linha digitável (47 ou 48 dígitos)").fill(line);
  await page.locator("form").getByRole("button", { name: "Salvar boleto" }).click();
  await expect(page.getByText("Itaú")).toBeVisible();

  // Marca parcela 1 como paga
  await page.getByRole("button", { name: "Marcar como pago" }).first().click();
  await page.locator("form").getByRole("button", { name: "Marcar como pago" }).click();
  await expect(page.getByText("Pago", { exact: true }).first()).toBeVisible();

  // Responde ao comentário do cliente
  await page.getByPlaceholder(/Responder ao cliente/).fill("Confirmado, boleto anexado!");
  await page.getByRole("button", { name: "Responder" }).click();
  await expect(page.getByText("Confirmado, boleto anexado!")).toBeVisible();

  // Cliente recarrega e vê a linha digitável + resposta do emissor
  await cli.reload();
  await expect(cli.getByText("Boletos das parcelas")).toBeVisible();
  await expect(cli.getByText("Itaú")).toBeVisible();
  await expect(cli.getByText("Confirmado, boleto anexado!")).toBeVisible();
  await ctx.close();

  // Busca global Ctrl+K encontra a proposta
  await page.keyboard.press("Control+k");
  const search = page.getByRole("dialog").locator("input");
  await expect(search).toBeVisible();
  await search.fill("Clínica");
  await expect(page.getByRole("dialog").getByText(/Clínica Vida/).first()).toBeVisible();
  await page.keyboard.press("Escape");
});

test("20. jornada sistêmica completa: cliente com foto → catálogo → proposta → aceite → boleto/recibo/cancelar → resultados → relogar e isolamento", async ({ page, browser }) => {
  const email = await signup(page);

  // 1) Criar cliente com foto/logo
  await page.goto("/clientes");
  await page.locator(".page-head").getByRole("button", { name: "Adicionar cliente" }).click();
  const cDlg = page.getByRole("dialog");
  await cDlg.locator("#n-new").fill("Estúdio Atlas");
  await cDlg.locator("#c-new").fill("Atlas Arquitetura");
  await cDlg.locator("#e-new").fill("contato@atlas.test");
  await cDlg.locator('input[type="file"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: tinyPng() });
  await cDlg.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Estúdio Atlas")).toBeVisible();
  await expect(page.locator(".tbl img.avatar").first()).toBeVisible();

  // 2) Criar item no catálogo
  await page.goto("/catalogo");
  await page.locator(".page-head").getByRole("button", { name: "Adicionar item" }).click();
  const catDlg = page.getByRole("dialog");
  await catDlg.locator("#n-new").fill("Projeto Executivo");
  await catDlg.locator("#p-new").fill("4000,00");
  await catDlg.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Projeto Executivo")).toBeVisible();

  // 3) Criar proposta com cliente + item do catálogo + 2 parcelas
  const propId = await newProposalFromTemplate(page);
  await page.locator("#client").click();
  await page.getByRole("option", { name: /Estúdio Atlas/ }).click();
  await page.locator("section#s-it > button.acc-head").click();
  await page.getByRole("button", { name: /Adicionar do catálogo/ }).click();
  await page.getByRole("option", { name: /Projeto Executivo/ }).click();
  await waitSaved(page);

  // 4) Enviar e aceitar pelo link do cliente (sem conta)
  const link = await sendAndGetLink(page);
  const { page: cli, ctx } = await asClient(browser, link);
  await signAsClient(cli, "Lucas Andrade");
  await expect(cli.getByText(/Aceita por Lucas Andrade/)).toBeVisible();
  await ctx.close();

  // 5) Cobrança: baixar parcela 1, abrir Recibo e cancelar parcela 2 com confirmação
  await page.reload();
  await expect(page.getByRole("heading", { name: "Cobranças por boleto" })).toBeVisible();
  await page.getByRole("button", { name: "Marcar como pago" }).first().click();
  await page.locator("form").getByRole("button", { name: "Marcar como pago" }).click();
  await expect(page.getByRole("button", { name: "Recibo" })).toBeVisible();
  await page.getByRole("button", { name: "Recibo" }).click();
  await expect(page.getByTestId("charge-receipt")).toContainText("Estúdio Atlas");
  await page.getByRole("dialog").getByRole("button", { name: "Fechar" }).last().click();

  await page.getByRole("button", { name: "Cancelar cobrança" }).first().click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar cobrança" }).click();
  await expect(page.getByText("Cancelado", { exact: true }).first()).toBeVisible();

  // 6) Resultados reflete os recebimentos
  await page.goto("/resultados");
  await expect(page.getByRole("heading", { name: "Resultados", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: /Relatório/ }).click();
  await expect(page.getByText("Estúdio Atlas").first()).toBeVisible();

  // 7) Sair, relogar e confirmar persistência
  await page.goto("/conta");
  await page.locator(".acct-btn:visible").click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await page.waitForURL(/\/$/);
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).first().click();
  await page.waitForURL("**/hoje");
  await page.goto(`/propostas/${propId}`);
  await expect(page.getByRole("button", { name: "Recibo" })).toBeVisible();

  // 8) Isolamento: outra conta não acessa a proposta
  const ctxOther = await browser.newContext();
  const pOther = await ctxOther.newPage();
  await signup(pOther);
  const resOther = await pOther.request.get(`/api/proposals/${propId}`);
  expect(resOther.status()).toBe(404);
  await ctxOther.close();
});

import { expect, type Browser, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

let n = 0;
export const uniqueEmail = (tag = "u") => `${tag}-${Date.now().toString(36)}-${++n}@edrin.test`;
export const PASSWORD = "senha-forte-e2e-1";

/** Fixa o idioma da interface antes de entrar: o padrão do produto é inglês. */
export async function setPortuguese(page: Page) {
  await page.goto("/entrar");
  await page.context().addCookies([{ name: "edrin_lang", value: "pt-BR", url: page.url() }]);
}

export async function signup(page: Page, email = uniqueEmail(), name = "Estúdio E2E", profile = true) {
  await setPortuguese(page);
  await page.goto("/criar-conta");
  await page.getByLabel("Seu nome ou estúdio").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL("**/hoje");
  if (profile) { await fillProfile(page); await page.goto("/hoje"); }
  return email;
}

/** Cria proposta pelo modelo e devolve o id da URL. */
export async function newProposalFromTemplate(page: Page) {
  await page.goto("/propostas/nova");
  await page.getByRole("button", { name: "Criar proposta" }).click();
  await page.waitForURL(/\/propostas\/[0-9a-f-]{36}$/);
  return page.url().split("/").pop()!;
}

/** Valores de teste válidos pelo dígito verificador. */
export const ISSUER_CNPJ = "11.222.333/0001-81";
export const CLIENT_CPF = "529.982.247-25";

/** Completa os dados da contratada (obrigatórios para assinar e enviar). */
export async function fillProfile(page: Page) {
  await page.goto("/conta");
  await page.getByLabel("Razão social ou nome completo").fill("Estúdio E2E Ltda");
  await page.getByLabel("CPF ou CNPJ", { exact: true }).fill(ISSUER_CNPJ);
  await page.getByRole("button", { name: "Salvar", exact: true }).first().click();
  await expect(page.getByText("Salvo", { exact: false }).first()).toBeVisible();
}

/** Lê o último código de assinatura gravado no log de e-mail do servidor de teste. */
export function lastSignatureCode(): string {
  const log = readFileSync("./data/e2e-outbox.log", "utf8");
  const m = [...log.matchAll(/código de assinatura é (\d{6})/g)].pop();
  if (!m) throw new Error("código de assinatura não encontrado no log");
  return m[1];
}

/** Assina como cliente na página pública. */
export async function signAsClient(page: Page, name: string, doc = CLIENT_CPF) {
  await page.getByLabel("Nome completo").first().fill(name);
  await page.getByLabel("CPF ou CNPJ").fill(doc);
  await page.getByRole("button", { name: "Enviar código por e-mail" }).click();
  await expect(page.getByText(/Código enviado para/)).toBeVisible();
  await page.getByLabel("Código de 6 dígitos").fill(lastSignatureCode());
  await page.locator("label[for=fcons]").click();
  await expect(page.getByRole("checkbox")).toBeChecked();
  await page.getByRole("button", { name: "Assinar proposta" }).click();
}

export async function addClientInEditor(page: Page, name: string, email: string) {
  const sec = page.locator("#s-cl");
  if ((await sec.count()) && (await sec.getAttribute("data-open")) !== "true") await sec.locator("button.acc-head").click();
  await page.locator("#client").click();
  await page.getByRole("option", { name: "+ Novo cliente" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("#n-new").fill(name);
  await dialog.locator("#e-new").fill(email);
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#client")).toContainText(name);
}

/** Último código de acesso ao link gravado no log de e-mail do servidor de teste. */
export function lastAccessCode(): string {
  const log = readFileSync("./data/e2e-outbox.log", "utf8");
  const m = [...log.matchAll(/código de acesso é (\d{6})/g)].pop();
  if (!m) throw new Error("código de acesso não encontrado no log");
  return m[1];
}

/** Confirma a identidade do cliente; sem isso o link não mostra conteúdo. */
export async function confirmAccess(page: Page) {
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(page.locator("#access-code")).toBeVisible();
  await page.locator("#access-code").fill(lastAccessCode());
  await page.getByRole("button", { name: "Abrir proposta" }).click();
  await expect(page.locator("#access-code")).toHaveCount(0);
}

export async function waitSaved(page: Page) {
  await expect(page.getByTestId("save-state")).toHaveText("Salvo", { timeout: 15000 });
}

export async function waitPreview(page: Page) {
  const tab = page.getByRole("button", { name: "Documento", exact: true }); // abaixo de 1280px o documento é uma aba
  if (await tab.isVisible()) await tab.click();
  const btn = page.getByTestId("load-pdf-preview");
  if (await btn.isVisible().catch(() => false)) await btn.click();
  await page.waitForFunction(() => document.querySelectorAll("[data-testid=pdf-pages] canvas").length > 0, null, { timeout: 40000 });
}

export async function sendAndGetLink(page: Page): Promise<string> {
  await waitSaved(page);
  await page.getByRole("button", { name: "Enviar proposta" }).click();
  await page.getByLabel("Sua senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Assinar e enviar" }).click();
  const link = page.getByTestId("public-link");
  await expect(link).toBeVisible();
  return (await link.textContent())!.trim();
}

export async function asClient(browser: Browser, url: string) {
  const ctx = await browser.newContext({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome/130 Safari/537.36" });
  const page = await ctx.newPage();
  await setPortuguese(page); // telas fora da proposta seguem o idioma escolhido no navegador
  await page.goto(url);
  await confirmAccess(page);
  return { page, ctx };
}

/** PNG 8x8 válido, montado byte a byte (com CRC), para os testes de upload de logo. */
export function tinyPng(): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(8, 0); ihdr.writeUInt32BE(8, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.concat(Array.from({ length: 8 }, () => Buffer.concat([Buffer.from([0]), Buffer.alloc(24, 0x80)])));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { setPortuguese } from "./helpers";

test("demo pública: sem conta, preenche, baixa o PDF e ele entra na lista da sessão", async ({ page }) => {
  await setPortuguese(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Ver demonstração" }).first().click();
  await page.waitForURL("**/demo");
  await expect(page.getByRole("heading", { name: /sem criar conta/ })).toBeVisible();
  await expect(page.getByLabel("Cliente (nome)")).toHaveValue("Marina Duarte");
  await expect(page.getByLabel("Empresa")).toHaveValue("Ateliê Horizonte");

  await page.getByLabel("Cliente (nome)").fill("Cliente Demo");
  await page.getByRole("textbox", { name: "Título" }).fill("Site e cardápio digital");
  await expect(page.getByText("R$ 3.300,00").first()).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("site-e-cardápio-digital.pdf");
  const path = await download.path();
  expect(path).toBeTruthy();
  const buf = readFileSync(path!);
  expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
  expect(buf.length).toBeGreaterThan(10_000);

  await expect(page.getByText("Últimas propostas desta sessão")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reabrir" })).toBeVisible();
});

test("demo pública: sem cliente, o baixar trava e diz o que falta", async ({ page }) => {
  await setPortuguese(page);
  await page.goto("/demo");
  await page.getByLabel("Cliente (nome)").fill("");
  await page.getByLabel("Empresa").fill("");
  await expect(page.getByText("Preencha o nome ou a empresa do cliente.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Baixar PDF" })).toBeDisabled();
});

import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { stepAt, hotp, base32Decode } from "../../src/lib/totp";
import { signedPdf } from "../helpers/signedPdf";
import { addClientInEditor, asClient, setPortuguese, newProposalFromTemplate, PASSWORD, sendAndGetLink, tinyPng, signAsClient, signup, uniqueEmail, waitPreview, waitSaved } from "./helpers";

// As jornadas rodam uma vez (no projeto desktop); a aparência fica em visual.spec.ts, nos dois tamanhos.
test.skip(({ viewport }) => (viewport?.width ?? 0) < 1000, "jornadas rodam no desktop");

test("1. primeiro uso: da conta ao primeiro link enviado em menos de 2 minutos", async ({ page }) => {
  const t0 = Date.now();
  await setPortuguese(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Criar conta" }).first().click();
  await signup(page);
  await expect(page.getByRole("heading", { name: "Sua primeira proposta em 2 minutos" })).toBeVisible();
  await page.getByRole("link", { name: "Nova proposta" }).click();
  await page.getByRole("button", { name: "Criar proposta" }).click();
  await page.waitForURL(/\/propostas\/[0-9a-f-]{36}$/);
  await addClientInEditor(page, "Ateliê Horizonte", "cliente@ateliehorizonte.test");
  await waitPreview(page);
  const link = await sendAndGetLink(page);
  const elapsed = (Date.now() - t0) / 1000;
  console.log(`primeiro uso: ${elapsed.toFixed(1)} s`);
  expect(link).toMatch(/\/p\/[\w-]{22}\.[\w-]{22}$/);
  expect(elapsed).toBeLessThan(120);
});

test("2. enviar e acompanhar: cliente abre, comenta; nova versão invalida o link antigo", async ({ page, browser }) => {
  await signup(page);
  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Studio Pardal", "caio@studiopardal.test");
  const link = await sendAndGetLink(page);
  await expect(page.getByText("Esta versão foi enviada e não pode ser editada")).toBeVisible();

  // dono abrindo o próprio link não conta como visualização
  const own = await page.context().newPage();
  await own.goto(link);
  await own.close();
  await page.reload();
  await expect(page.locator(".pill").first()).toHaveText("Enviada");

  const { page: cp, ctx } = await asClient(browser, link);
  await expect(cp.getByRole("heading", { name: "Projeto de site", level: 1 })).toBeVisible();
  await cp.getByLabel("Seu comentário").fill("Dá para parcelar em 4 vezes?");
  await cp.locator("#ca").fill("Caio Pardal");
  await cp.getByRole("button", { name: "Enviar comentário" }).click();
  await expect(cp.getByText("Comentário enviado.")).toBeVisible();

  await page.reload();
  await expect(page.locator(".pill").first()).toHaveText("Vista");
  await expect(page.getByText("Dá para parcelar em 4 vezes?")).toBeVisible();
  await expect(page.getByText("Cliente abriu pela primeira vez")).toBeVisible();

  await openVersions(page);
  await page.getByRole("button", { name: "Nova versão" }).click();
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.getByText("versão 2")).toBeVisible();
  await cp.reload();
  await expect(cp.getByText("Há uma versão mais nova desta proposta")).toBeVisible();
  await expect(cp.getByRole("button", { name: "Enviar código por e-mail" })).toHaveCount(0);
  await ctx.close();
});

test("3. assinatura pelo cliente: código por e-mail, registro e verificação pública", async ({ page, browser }) => {
  await signup(page);
  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Oficina Tomé", "tome@oficinatome.test");
  const link = await sendAndGetLink(page);

  const { page: cp, ctx } = await asClient(browser, link);
  await signAsClient(cp, "Tomé Ribeiro");
  await expect(cp.getByText(/Aceita por Tomé Ribeiro em/)).toBeVisible();
  await cp.reload();
  await expect(cp.getByText(/Aceita por Tomé Ribeiro em/)).toBeVisible();
  await expect(cp.getByRole("button", { name: "Assinar proposta" })).toHaveCount(0);
  const verify = cp.locator('a[href^="/verificar/"]').first();
  await verify.click();
  await expect(cp.getByText("Íntegro")).toBeVisible();
  await expect(cp.getByText("Tomé Ribeiro")).toBeVisible();
  await ctx.close();

  await page.reload();
  await expect(page.locator(".pill").first()).toHaveText("Aceita");
  await expect(page.getByText("Aceita por Tomé Ribeiro").first()).toBeVisible();
  await expect(page.getByText("Cliente aceitou")).toBeVisible();
});

test("4. reaproveitar: duplicar, salvar como modelo, usar o modelo e o catálogo", async ({ page }) => {
  await signup(page);
  const id = await newProposalFromTemplate(page);
  await page.getByLabel("Nome do modelo").fill("Meu modelo");
  await page.getByRole("button", { name: "Salvar como modelo" }).last().click();
  await page.goto("/modelos");
  await expect(page.getByText("Meu modelo")).toBeVisible();

  await page.goto(`/propostas/${id}`);
  await addClientInEditor(page, "Cliente Recorrente", "rec@cliente.test");
  await waitSaved(page);
  await sendAndGetLink(page);
  await openVersions(page);
  await page.getByRole("button", { name: "Duplicar" }).click();
  await page.waitForURL((u) => u.pathname.startsWith("/propostas/") && !u.pathname.endsWith(id));
  await expect(page.locator("h1")).toContainText("cópia");
  await expect(page.locator("#client")).not.toContainText("Sem cliente"); // cliente recorrente já preenchido

  await page.goto("/catalogo");
  await page.locator(".page-head").getByRole("button", { name: "Adicionar item" }).click();
  await page.locator("#n-new").fill("Hora de consultoria");
  await page.locator("#p-new").fill("250,00");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Hora de consultoria")).toBeVisible();
});

test("5. dados: exportar, importar em outra conta, CSV e apagar a conta", async ({ page, browser }) => {
  const email = await signup(page);
  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Livraria Bússola", "rui@bussola.test");
  await waitSaved(page);
  await page.goto("/conta");
  await openData(page);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Exportar tudo (JSON)" }).click()]);
  const path = await dl.path();
  const dump = JSON.parse(readFileSync(path, "utf8"));
  expect(dump.format).toBe("edrin-export");
  expect(dump.proposals).toHaveLength(1);
  expect(JSON.stringify(dump)).not.toContain("scrypt$");

  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await signup(p2);
  await p2.goto("/conta");
  await openData(p2);
  await p2.locator('input[type=file][aria-label="Importar backup (JSON)"]').setInputFiles(path);
  await expect(p2.getByText(/1 propostas/)).toBeVisible();
  await p2.goto("/propostas");
  await expect(p2.getByText("Projeto de site")).toBeVisible();
  await p2.goto("/clientes");
  await p2.locator('input[type=file][aria-label="Importar CSV"]').setInputFiles({ name: "c.csv", mimeType: "text/csv", buffer: Buffer.from("nome,empresa,email\nAna Lima,Padaria,ana@padaria.test\n") });
  await expect(p2.getByText("Ana Lima")).toBeVisible();
  await ctx2.close();

  // apagar conta: só habilita com o e-mail certo
  await page.goto("/conta");
  await openData(page, "Apagar conta");
  const del = page.locator("#danger-body").getByRole("button", { name: "Apagar conta" });
  await expect(del).toBeDisabled();
  await page.getByLabel("Digite seu e-mail para confirmar").fill(email);
  await del.click();
  await page.waitForURL("/");
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).first().click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
});

test("6. segurança: rotas protegidas, origem cruzada e link inexistente", async ({ page, request, baseURL }) => {
  await setPortuguese(page);
  await page.goto("/hoje");
  await expect(page).toHaveURL(/\/entrar$/);
  expect((await request.get("/api/proposals")).status()).toBe(401);
  const cross = await request.post("/api/auth/login", { data: { email: "a@b.test", password: "x" }, headers: { Origin: "https://evil.example" } });
  expect(cross.status()).toBe(403);
  const miss = await page.goto(`${baseURL}/p/${"x".repeat(22)}`);
  expect(miss?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Link indisponível" })).toBeVisible();
  const health = await request.get("/api/health");
  expect(await health.json()).toMatchObject({ status: "ok", db: "ok" });
  const email = uniqueEmail("sec");
  const ok = await request.post("/api/auth/signup", { data: { name: "S", email, password: PASSWORD, locale: "pt-BR" }, headers: { Origin: baseURL! } });
  expect(ok.status()).toBe(201);
});

test("7. redefinir senha pelo link enviado ao e-mail (driver de log)", async ({ page }) => {
  const email = await signup(page);
  await page.context().clearCookies();
  await setPortuguese(page);
  await page.goto("/esqueci");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText(/Se esse e-mail tiver conta/)).toBeVisible();
  const log = readFileSync("./data/e2e-outbox.log", "utf8");
  const token = /redefinir\/([\w-]+)/.exec(log.split("--- ").filter((b) => b.includes(email)).pop()!)![1];
  await page.goto(`/redefinir/${token}`);
  await page.getByLabel("Nova senha").fill("outra-senha-forte-2");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Senha trocada")).toBeVisible();
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("outra-senha-forte-2");
  await page.getByRole("button", { name: "Entrar" }).first().click();
  await page.waitForURL("**/hoje");
});

async function openData(page: import("@playwright/test").Page, title = "Seus dados") {
  await page.getByRole("tab", { name: "Preferências e dados" }).click();
  await page.locator("button.acc-head", { hasText: title }).click();
}
async function openSection(page: import("@playwright/test").Page, id: string) {
  const sec = page.locator(`#${id}`);
  if ((await sec.getAttribute("data-open")) !== "true") await sec.locator("button.acc-head").click();
}
async function openPdfSection(page: import("@playwright/test").Page) {
  await openSection(page, "s-pdf");
}
/** Link/Mensagem/Versões moram atras do menu ... do cabecalho. */
async function openVersions(page: import("@playwright/test").Page) {
  await page.locator(".page-head").getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Versões" }).click();
}

test("8. editor: total, parcelas e PDF coerentes e em inglês", async ({ page }) => {
  await signup(page);
  await newProposalFromTemplate(page);
  await openSection(page, "s-it");
  await expect(page.getByTestId("total")).toHaveText(/R\$\s*6\.200,00/);
  await page.locator("#dtype").click();
  await page.getByRole("option", { name: "Percentual" }).click();
  await page.locator("#dval").fill("10");
  await expect(page.getByTestId("total")).toHaveText(/R\$\s*5\.580,00/);
  await openSection(page, "s-cond");
  await page.locator("#inst").fill("3");
  await openSection(page, "s-it");
  await expect(page.getByTestId("totals")).toContainText("3 × R$ 1.860,00");
  await waitSaved(page);
  await openPdfSection(page);
  await page.getByRole("button", { name: /EN — English/ }).click();
  await waitPreview(page);
  await waitSaved(page);
  await page.reload();
  await openPdfSection(page);
  await expect(page.getByRole("button", { name: /EN — English/ })).toHaveAttribute("aria-pressed", "true");
  // inglês leva o dólar; a moeda continua escolhível e o valor não é convertido
  await expect(page.getByTestId("inspector-total")).toHaveText(/^\$5,580\.00$/);
  await expect(page.getByRole("button", { name: "US$ USD" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "R$ BRL" }).click();
  await expect(page.getByTestId("inspector-total")).toHaveText(/R\$\s*5,580\.00/);
  await page.getByRole("button", { name: "US$ USD" }).click();
  await waitSaved(page);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar PDF" }).click()]);
  const buf = readFileSync((await dl.path())!);
  expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
});

test("9. modelos: criar em branco, editar o conteúdo e usar numa proposta nova", async ({ page }) => {
  await signup(page);
  await page.goto("/modelos");
  await page.locator(".page-head").getByRole("button", { name: "Criar modelo" }).click();
  await page.getByLabel("Nome do modelo").fill("Landing page rápida");
  await page.getByLabel("Começar de").click();
  await page.getByRole("option", { name: "Em branco" }).click();
  await page.getByRole("button", { name: "Criar e editar" }).click();
  await page.waitForURL(/\/modelos\/[0-9a-f-]{36}$/);
  await page.locator("#scope").fill("Uma página com formulário de contato.");
  await openSection(page, "s-it");
  await page.getByRole("button", { name: "Item em branco" }).click();
  await page.getByLabel("Item 1", { exact: true }).fill("Página única");
  await waitSaved(page);
  await page.goto("/modelos");
  await expect(page.getByText("Landing page rápida")).toBeVisible();
  await page.locator(".card", { hasText: "Landing page rápida" }).getByRole("link", { name: "Usar" }).click();
  await page.getByRole("button", { name: "Criar proposta" }).click();
  await page.waitForURL(/\/propostas\/[0-9a-f-]{36}$/);
  await expect(page.locator("#scope")).toHaveValue("Uma página com formulário de contato.");
});

test("10. logo da loja: envia PNG, aparece no menu e some ao remover", async ({ page }) => {
  await signup(page);
  await page.goto("/conta");
  const png = tinyPng();
  await page.locator('input[type=file][aria-label="Escolher imagem"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("Logo salvo.")).toBeVisible();
  await expect(page.locator(".topbar-logo")).toBeVisible();
  await page.getByRole("button", { name: "Remover logo" }).click();
  await expect(page.getByText("Logo removido.")).toBeVisible();
  await expect(page.locator(".topbar-logo")).toHaveCount(0);
});

test("11. propostas paginadas e relatório com dados", async ({ page, request, baseURL }) => {
  await signup(page);
  await page.goto("/propostas");
  await expect(page.getByRole("heading", { name: "Propostas", level: 1 })).toBeVisible();
  for (const n of [1, 2, 3]) {
    const r = await page.request.post("/api/proposals", { data: { clientId: null }, headers: { Origin: baseURL! } });
    expect(r.status()).toBe(201);
    void n;
  }
  await page.goto("/propostas?q=nova");
  await expect(page.locator(".tbl tbody tr")).toHaveCount(3);
  await page.goto("/propostas?q=nada-disso");
  await expect(page.getByText("Nada encontrado")).toBeVisible();
  await page.goto("/resultados");
  await expect(page.getByRole("heading", { name: "Resultados", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "12 meses" }).click();
  await expect(page).toHaveURL(/period=365/);
  const csv = await page.request.get("/api/report?period=365");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  void request;
});

test("12. campos faltando: o editor lista o que falta e leva ao campo; quantidade 0 não perde o rascunho", async ({ page }) => {
  await signup(page);
  await newProposalFromTemplate(page);
  await openSection(page, "s-it");
  await page.getByLabel("Qtd. 1").fill("0");
  await page.getByLabel("Item 1", { exact: true }).fill("");
  await waitSaved(page); // rascunho incompleto salva do mesmo jeito
  await page.getByRole("button", { name: "Enviar proposta" }).click();
  const box = page.locator(".problems");
  await expect(box).toContainText("Escolha o cliente");
  await expect(box).toContainText("Item 1: falta o nome");
  await expect(box).toContainText("Item 1: a quantidade precisa ser maior que 0");
  await expect(page.getByLabel("Item 1", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await box.getByRole("button", { name: "Ir ao campo" }).first().click();
  await expect(page.locator("#client")).toBeFocused();
  await page.reload();
  await openSection(page, "s-it");
  await expect(page.getByLabel("Qtd. 1")).toHaveValue("0");
  // corrige tudo e a lista some
  await addClientInEditor(page, "Cliente Completo", "completo@cliente.test");
  await openSection(page, "s-it");
  await page.getByLabel("Item 1", { exact: true }).fill("Design das telas");
  await page.getByLabel("Qtd. 1").fill("1");
  await waitSaved(page);
  await page.getByRole("button", { name: "Enviar proposta" }).click();
  await expect(page.getByRole("heading", { name: "Assinar e enviar" })).toBeVisible(); // sem pendência: abre a confirmação
});

test("13. autenticador: ativar, enviar exige o código, recuperação e desativar", async ({ page }) => {
  await signup(page);
  await page.goto("/conta");
  await page.getByRole("tab", { name: "Segurança" }).click();
  await page.getByRole("button", { name: "Ativar autenticador" }).click();
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  const at = (ms: number) => hotp(base32Decode(secret), stepAt(ms));
  await page.getByLabel("Código de 6 dígitos").fill(at(Date.now()));
  await page.getByRole("button", { name: "Confirmar e ativar" }).click();
  await expect(page.getByTestId("recovery-codes")).toBeVisible();
  const codes = (await page.getByTestId("recovery-codes").locator("span").allTextContents()).map((c) => c.trim());
  expect(codes).toHaveLength(8);
  await page.getByRole("button", { name: "Códigos guardados" }).click();
  await expect(page.getByText("Autenticador ativo")).toBeVisible();

  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Cliente OTP", "otp@cliente.test");
  await waitSaved(page);
  await page.getByRole("button", { name: "Enviar proposta" }).click();
  await page.getByLabel("Sua senha").fill(PASSWORD);
  await expect(page.getByRole("button", { name: "Assinar e enviar" })).toBeDisabled(); // falta o código
  await page.getByLabel("Código do autenticador").fill("000000");
  await page.getByRole("button", { name: "Assinar e enviar" }).click();
  await expect(page.locator("p.err")).toContainText("Código do autenticador incorreto");
  // o passo atual já foi usado na ativação: usa o próximo (a janela aceita 1 passo à frente)
  await page.getByLabel("Código do autenticador").fill(at(Date.now() + 30_000));
  await page.getByRole("button", { name: "Assinar e enviar" }).click();
  await expect(page.getByTestId("public-link")).toBeVisible();

  // recuperação: código de uso único para desativar
  await page.goto("/conta");
  await page.getByRole("tab", { name: "Segurança" }).click();
  await page.getByRole("button", { name: "Desativar autenticador" }).first().click();
  await page.getByLabel("Sua senha").fill(PASSWORD);
  await page.getByLabel("Código do autenticador").fill(codes[0]);
  await page.getByRole("button", { name: "Desativar autenticador" }).last().click();
  await expect(page.getByRole("button", { name: "Ativar autenticador" })).toBeVisible();
});

test("14. PDF assinado no gov.br/ICP-Brasil: anexa, confere o assinante e recusa arquivo de outro documento", async ({ page }) => {
  await signup(page);
  await newProposalFromTemplate(page);
  await addClientInEditor(page, "Cliente ICP", "icp@cliente.test");
  await sendAndGetLink(page);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const hash = ((await (await page.request.get(`/api/proposals/${id}`)).json()) as { proposal: { latest: { docHash: string } } }).proposal.latest.docHash;
  await openSection(page, "ext-sign");
  const file = page.locator("#ext-file");

  await file.setInputFiles({ name: "outra.pdf", mimeType: "application/pdf", buffer: signedPdf("f".repeat(64)) });
  await expect(page.locator("p.err")).toContainText("não é desta versão");

  await file.setInputFiles({ name: "proposta-assinada.pdf", mimeType: "application/pdf", buffer: signedPdf(hash, { name: "ESTUDIO E2E:52998224725" }) });
  const res = page.getByTestId("external-result");
  await expect(res).toContainText("Assinatura conferida");
  await expect(res).toContainText("ESTUDIO E2E:52998224725");
  await page.reload();
  await expect(page.getByTestId("external-result")).toContainText("proposta-assinada.pdf");
  const dl = await page.request.get(`/api/proposals/${id}/signed-pdf`);
  expect(dl.headers()["content-type"]).toContain("application/pdf");

  await page.getByRole("button", { name: "Remover" }).click();
  await expect(page.getByTestId("external-result")).toHaveCount(0);
});

// Dados de demonstração (todos fictícios) criados pela própria API, para prints, demo e testes manuais.
// Uso: BRIO_DB=./data/demo.db npm run dev   e em outro terminal:   npm run seed
// Conta de demonstração: demo@edrin.test / demo-edrin-2026 (só existe onde você rodar o seed).
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const DB = process.env.BRIO_DB ?? "./data/brio.db";
const EMAIL = "demo@edrin.test";
const PASSWORD = "demo-edrin-2026";
// O código de assinatura do cliente vai por e-mail; sem SMTP ele cai neste arquivo (BRIO_OUTBOX, o mesmo do servidor).
const OUTBOX = process.env.BRIO_OUTBOX ?? "./data/outbox.log";
let cookie = "";

async function call(path, method = "GET", body, extra = {}) {
  const res = await fetch(BASE + path, {
    method, redirect: "manual",
    headers: { "Content-Type": "application/json", Origin: BASE, ...(cookie ? { Cookie: cookie } : {}), ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
  return data;
}

const login = await call("/api/auth/login", "POST", { email: EMAIL, password: PASSWORD }).then(() => true, () => false);
if (!login) await call("/api/auth/signup", "POST", { name: "Estúdio Exemplo", email: EMAIL, password: PASSWORD, locale: "pt-BR" });
if ((await call("/api/proposals")).length > 0) { console.log("já tem dados; nada a fazer"); process.exit(0); }
await call("/api/settings", "PUT", {
  name: "Estúdio Exemplo", issuerEmail: "contato@estudio-exemplo.test", locale: "pt-BR",
  legalName: "Estúdio Exemplo Ltda", document: "11.222.333/0001-81", phone: "(21) 90000-0000", website: "estudio-exemplo.test", address: "Rio de Janeiro, RJ",
  about: "Estúdio pequeno de design e desenvolvimento para negócios locais. Trabalhamos em ciclos curtos, com entregas combinadas por escrito e demonstração a cada etapa.",
  paymentInfo: "Pix (chave CNPJ 11.222.333/0001-81) ou transferência para o Banco Exemplo, agência 0001, conta 12345-6, em nome de Estúdio Exemplo Ltda.",
});

const clients = {};
for (const [name, company, email] of [
  ["Marina Duarte", "Ateliê Horizonte", "marina@atelie-horizonte.test"], ["Caio Pardal", "Studio Pardal", "caio@studio-pardal.test"],
  ["Tomé Ribeiro", "Oficina Tomé", "tome@oficina-tome.test"], ["Dra. Aurora Lima", "Clínica Aurora", "contato@clinica-aurora.test"],
  ["Flor Sales", "Padaria Flor de Sal", "flor@flor-de-sal.test"], ["Rui Bússola", "Livraria Bússola", "rui@livraria-bussola.test"], ["Maré Costa", "Café Maré", "mare@cafe-mare.test"],
]) clients[company] = (await call("/api/clients", "POST", { name, company, email })).id;

const catalog = await call("/api/catalog");
const tpl = (await call("/api/templates"))[0];
const item = (name, description, unit, price, qty = 1, extra = {}) => ({ name, description, unit, group: "", optional: false, qtyH: qty * 100, priceCents: Math.round(price * 100), ...extra });
const send = (id) => call(`/api/proposals/${id}/send`, "POST", { password: PASSWORD });
async function sign(token, name, document) {
  const { challengeId } = await call(`/api/p/${token}/code`, "POST", { name, document });
  const log = readFileSync(OUTBOX, "utf8");
  const code = [...log.matchAll(/código de assinatura é (\d{6})/g)].pop()[1];
  await call(`/api/p/${token}/accept`, "POST", { challengeId, code, consent: true });
}

async function make(company, title, items, over = {}) {
  const p = await call("/api/proposals", "POST", { templateId: tpl.id, clientId: clients[company] });
  const data = { ...p.latest.data, title, items, ...over };
  delete data.snapshot;
  await call(`/api/proposals/${p.id}`, "PUT", { data, clientId: clients[company] });
  return p.id;
}
const open = async (id) => {
  const v = (await call(`/api/proposals/${id}`)).proposal.latest;
  await fetch(`${BASE}/p/${v.token}`, { headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) Chrome/130 Safari/537.36" } });
  return v.token;
};

const rich = {
  context: "O ateliê atende por mensagem e o cardápio mora num PDF que ninguém atualiza. Os pedidos se perdem e a equipe repete as mesmas respostas todo dia.",
  objectives: "Ter um site que apareça no Google e conte a história do ateliê\nColocar o cardápio no ar, atualizável pela própria equipe\nReduzir as perguntas repetidas no WhatsApp",
  approach: "Trabalho em ciclos de duas semanas. Ao fim de cada ciclo há uma demonstração de 30 minutos e a lista do que vem a seguir. Toda decisão fica registrada por escrito.",
  deliverables: "Site institucional responsivo com 5 páginas\nCardápio digital com QR code por mesa\nPainel simples para atualizar o cardápio\nPublicação no domínio do cliente e treinamento de 1 hora",
  outOfScope: "Produção de fotos e textos\nTráfego pago e gestão de redes sociais\nIntegração com sistema de pagamento ou de entregas",
  assumptions: "O cliente envia textos e fotos até o 5º dia útil\nHá uma pessoa responsável por aprovar cada etapa em até 3 dias úteis\nO domínio e a hospedagem são do cliente (ou contratados à parte)",
  phases: [
    { name: "Descoberta", duration: "1 semana", description: "Entrevista, mapa do site e revisão dos textos" },
    { name: "Design", duration: "2 semanas", description: "Telas principais e aprovação" },
    { name: "Desenvolvimento", duration: "3 semanas", description: "Site, cardápio e painel" },
    { name: "Publicação", duration: "1 semana", description: "Ajustes finais, publicação e treinamento" },
  ],
  clauses: [
    { title: "Revisões", body: "Estão incluídas duas rodadas de revisão por etapa. Cada rodada reúne todos os ajustes de uma só vez. Pedidos fora do escopo são orçados à parte, antes de serem feitos." },
    { title: "Propriedade intelectual", body: "Após a quitação integral, o cliente passa a deter os direitos de uso dos entregáveis finais. Materiais de terceiros seguem as licenças de origem." },
  ],
  nextSteps: "Assinar a proposta pelo link\nPagar a entrada\nEnviar textos e fotos para começarmos a descoberta",
};
const scope = "Design e desenvolvimento, com uma rodada de revisão antes da entrega.\n\nO conteúdo (textos e fotos) é enviado pelo cliente.";
const a = await make("Ateliê Horizonte", "Site e cardápio digital", [
  item("Design das telas", "Telas principais e sistema de design", "projeto", 2400), item("Desenvolvimento do site", "Site responsivo e publicação", "projeto", 3800), item("Cardápio digital com QR", "Cardápio por mesa com QR code", "projeto", 1000),
  item("Manutenção mensal", "Hospedagem, atualizações e suporte", "mês", 300, 1, { optional: true }),
], { scope, ...rich, discount: { type: "pct", bp: 500 }, installments: 3, validityDays: 20 });
await send(a); await open(a);

const b = await make("Studio Pardal", "Identidade visual", [item("Logo e variações", "", "projeto", 2800), item("Manual de marca", "Cores, tipografia e usos", "projeto", 2000)], { scope, installments: 2, validityDays: 4 });
await send(b);

const c = await make("Oficina Tomé", "App de pedidos", [item("Descoberta e protótipo", "", "projeto", 3000), item("App de pedidos", "Android e iOS", "projeto", 9000)], { scope, installments: 4, entry: { type: "pct", bp: 3000 } });
const tc = await send(c).then((p) => p.latest.token);
await open(c);
await call(`/api/p/${tc}/comment`, "POST", { author: "Tomé Ribeiro", body: "Dá para dividir em 4 vezes?" });
await sign(tc, "Tomé Ribeiro", "111.444.777-35");

const d = await make("Clínica Aurora", "Landing page", [item("Landing page", "Uma página, com formulário", "projeto", 3500)], { scope });
await send(d); await open(d);

const e = await make("Padaria Flor de Sal", "E-commerce de encomendas", [item("Loja virtual", "Catálogo e pedidos", "projeto", 6400)], { scope });
void e;

const f = await make("Livraria Bússola", "Clube de leitura", [item("Sistema de assinaturas", "", "projeto", 8900)], { scope });
const tf = await send(f).then((p) => p.latest.token);
await call(`/api/p/${tf}/decline`, "POST", { reason: "Ficou fora do orçamento deste trimestre." });

const g = await make("Café Maré", "Site institucional", [item("Site institucional", "5 páginas", "projeto", 4200)], { scope, validityDays: 5 });
await send(g);

// um rascunho completo, para a tela do editor
await make("Ateliê Horizonte", "Redesenho do site institucional", [
  item("Pesquisa e arquitetura de conteúdo", "Mapa do site e revisão dos textos", "projeto", 1800), item("Design das telas", "Telas principais e sistema de design", "projeto", 2400), item("Desenvolvimento e publicação", "Site responsivo, formulário e publicação", "projeto", 3800),
].map((it, i) => ({ ...it, group: i === 0 ? "Fase 1: Descoberta" : "Fase 2: Entrega" })), { scope, ...rich, discount: { type: "pct", bp: 500 }, installments: 3, validityDays: 15, terms: "50% para começar e 50% na entrega.\n\nO prazo conta a partir do envio do conteúdo pelo cliente." });

// datas relativas: "vista há 4 dias", "vence amanhã" e uma expirada (a API não deixa forjar o relógio)
const db = new DatabaseSync(DB);
const iso = (days) => new Date(Date.now() + days * 86_400_000).toISOString();
const setDates = (id, sent, expires, viewed) => db.prepare("UPDATE versions SET sent_at=?, expires_at=?, viewed_at=COALESCE(?, viewed_at), updated_at=? WHERE proposal_id=? AND version=(SELECT max(version) FROM versions WHERE proposal_id=?)").run(sent, expires, viewed, sent, id, id);
setDates(a, iso(-6), iso(14), iso(-4));
setDates(b, iso(-3), iso(1), null);
setDates(g, iso(-9), iso(-1), null);
db.close();
await call("/api/proposals"); // dispara a expiração por leitura
console.log("seed ok: entre com", EMAIL);

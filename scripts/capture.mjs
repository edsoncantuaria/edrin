// Refaz as capturas reais da landing em PT-BR (R$) e EN (US$) + variantes WebP.
// Uso: npm run build && npm run capture
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "@playwright/test";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.CAPTURE_PORT ?? 3230);
const BASE = `http://127.0.0.1:${PORT}`;
const DB = resolve(ROOT, "data/cap-bilingual.db");
const OUTBOX = resolve(ROOT, "data/cap-outbox.log");
const WIDTHS = { editor: [640, 1028], hoje: [640, 1000], propostas: [640, 1000], link: [390, 780] };

for (const f of [DB, `${DB}-wal`, `${DB}-shm`, OUTBOX]) rmSync(f, { force: true });

const srv = spawn("node", [".next/standalone/server.js"], {
  cwd: ROOT,
  env: {
    ...process.env,
    PORT: String(PORT),
    HOSTNAME: "127.0.0.1",
    BRIO_DB: DB,
    BRIO_OUTBOX: OUTBOX,
    BRIO_SECRET: "capture-secret-not-for-production-00",
    BRIO_BASE_URL: BASE,
    BRIO_MAIL_LOG: "1",
    BRIO_LIMIT_LOGIN: "1000",
    BRIO_LIMIT_SIGNUP: "1000",
    BRIO_LIMIT_PUBLIC: "5000",
    NODE_ENV: "production",
  },
  stdio: "ignore",
});

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server did not start");
}

function makeWebp(dir, name, widths) {
  const src = resolve(dir, `${name}.jpg`);
  for (const w of widths) {
    const dst = resolve(dir, `${name}-${w}.webp`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-vf", `scale=${w}:-1`, "-c:v", "libwebp", "-quality", "78", dst]);
  }
}

async function seedEnglish() {
  let cookie = "";
  async function api(path, method = "GET", body) {
    const res = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: { "Content-Type": "application/json", Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie?.() ?? [];
    if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`EN seed ${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
    return data;
  }

  const EMAIL = "demo-en@edrin.test";
  const PASS = "demo-edrin-2026";
  await api("/api/auth/signup", "POST", { name: "Northstar Studio", email: EMAIL, password: PASS });
  await api("/api/settings", "PUT", {
    name: "Northstar Studio",
    locale: "en",
    issuerEmail: EMAIL,
    legalName: "Northstar Studio LLC",
    document: "11.222.333/0001-81",
    phone: "+1 (415) 555-0148",
    website: "https://northstar.example",
    address: "San Francisco, CA",
    about: "Independent web design and engineering studio building fast sites and client tools.",
    paymentInfo: "ACH bank transfer or invoice. 2 equal installments.",
  });

  const c1 = await api("/api/clients", "POST", { name: "Claire Bennett", company: "Harbor Architecture", email: "claire@harbor.test", document: "529.982.247-25" });
  const c2 = await api("/api/clients", "POST", { name: "Daniel Brooks", company: "Maple Roasters", email: "daniel@maple.test" });
  const c3 = await api("/api/clients", "POST", { name: "Hannah Reed", company: "Linden Health", email: "hannah@linden.test" });

  // 1) Draft proposal for Editor screenshot (EN + USD)
  const pDraft = await api("/api/proposals", "POST", { clientId: c1.id });
  await api(`/api/proposals/${pDraft.id}`, "PUT", {
    clientId: c1.id,
    data: {
      title: "Website redesign & CMS",
      context: "Harbor Architecture needs a faster portfolio site that highlights recent commercial projects and brings in qualified inquiries.",
      objectives: "Cut mobile load times under 1.5s\nMake case studies easy to publish without a developer\nImprove lead conversion on project pages",
      approach: "Weekly checkpoints with live staging links so decisions happen early.",
      scope: "Information architecture, responsive visual design, and full implementation with CMS.",
      deliverables: "Interactive prototype\nResponsive 8-page website\nCMS training guide",
      outOfScope: "Paid ad campaigns\nCustom photography",
      assumptions: "Copy and project photos delivered in week 1.",
      phases: [
        { name: "Discovery & wireframes", duration: "1 week", description: "Sitemap and key page layouts." },
        { name: "Visual design", duration: "2 weeks", description: "Design system and desktop/mobile screens." },
        { name: "Build & launch", duration: "2 weeks", description: "Frontend build, CMS setup and QA." },
      ],
      paymentNote: "2 installments via invoice or ACH transfer.",
      clauses: [{ title: "Revisions", body: "Includes two focused rounds of revisions per phase." }],
      nextSteps: "Accept this proposal online\nKickoff call within 48 hours",
      showAbout: true,
      items: [
        { name: "UX & visual design", description: "Design system and responsive layouts for 8 pages.", unit: "project", group: "Design", optional: false, qtyH: 100, priceCents: 280000 },
        { name: "Frontend & CMS build", description: "Fast static/SSR build with structured case studies.", unit: "project", group: "Engineering", optional: false, qtyH: 100, priceCents: 360000 },
        { name: "SEO & analytics setup", description: "Technical SEO, metadata and privacy-friendly analytics.", unit: "project", group: "Launch", optional: false, qtyH: 100, priceCents: 80000 },
        { name: "Monthly care plan", description: "Updates, backups and priority support.", unit: "month", group: "Optional", optional: true, qtyH: 100, priceCents: 45000 },
      ],
      discount: { type: "none" },
      tax: { bp: 0, mode: "added" },
      installments: 2,
      entry: { type: "none" },
      validityDays: 15,
      lang: "en",
      currency: "USD",
      palette: "papel",
      terms: "Valid for 15 days. Timeline starts upon acceptance.",
    },
  });

  // 2) Sent & viewed proposal for Public Link screenshot (EN + USD, ink cover)
  const pView = await api("/api/proposals", "POST", { clientId: c2.id });
  await api(`/api/proposals/${pView.id}`, "PUT", {
    clientId: c2.id,
    data: {
      title: "Online store & wholesale portal",
      context: "Maple Roasters wants a clean storefront and wholesale ordering page.",
      objectives: "Launch online ordering in 4 weeks\nAutomate wholesale price lists",
      approach: "Focused 4-week sprint with weekly reviews.",
      scope: "Storefront design, product catalog setup, and wholesale request flow.",
      deliverables: "Storefront + mobile checkout\nWholesale catalog page",
      outOfScope: "ERP integration",
      assumptions: "Product list ready in CSV.",
      phases: [
        { name: "Design", duration: "2 weeks", description: "Brand-aligned storefront screens." },
        { name: "Implementation", duration: "2 weeks", description: "Catalog, testing and launch." },
      ],
      paymentNote: "2 equal installments.",
      clauses: [],
      nextSteps: "Review and sign below to lock the start date.",
      showAbout: true,
      items: [
        { name: "Storefront UI design", description: "Home, catalog, product and mobile views.", unit: "project", group: "", optional: false, qtyH: 100, priceCents: 240000 },
        { name: "Web implementation", description: "Responsive build and wholesale portal.", unit: "project", group: "", optional: false, qtyH: 100, priceCents: 420000 },
        { name: "Email templates pack", description: "Order and welcome email layouts.", unit: "pack", group: "", optional: true, qtyH: 100, priceCents: 60000 },
      ],
      discount: { type: "none" },
      tax: { bp: 0, mode: "added" },
      installments: 2,
      entry: { type: "none" },
      validityDays: 14,
      lang: "en",
      currency: "USD",
      palette: "tinta",
      terms: "Valid for 14 days.",
    },
  });
  const sentView = await api(`/api/proposals/${pView.id}/send`, "POST", { password: PASS });

  // 3) Accepted proposal for Today/Proposals richness (EN + USD)
  const pAcc = await api("/api/proposals", "POST", { clientId: c3.id });
  await api(`/api/proposals/${pAcc.id}`, "PUT", {
    clientId: c3.id,
    data: {
      title: "Patient onboarding web app",
      context: "",
      objectives: "",
      approach: "",
      scope: "Digital intake forms and appointment reminders.",
      deliverables: "",
      outOfScope: "",
      assumptions: "",
      phases: [],
      paymentNote: "",
      clauses: [],
      nextSteps: "",
      showAbout: true,
      items: [{ name: "Web app build", description: "Forms, scheduling and notifications.", unit: "project", group: "", optional: false, qtyH: 100, priceCents: 540000 }],
      discount: { type: "none" },
      tax: { bp: 0, mode: "added" },
      installments: 2,
      entry: { type: "none" },
      validityDays: 15,
      lang: "en",
      currency: "USD",
      palette: "papel",
      terms: "",
    },
  });
  const sentAcc = await api(`/api/proposals/${pAcc.id}/send`, "POST", { password: PASS });

  await fetch(`${BASE}/p/${sentView.latest.token}`, { headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) Chrome/130 Safari/537.36" } });
  const ch = await api(`/api/p/${sentAcc.latest.token}/code`, "POST", { name: "Hannah Reed", document: "529.982.247-25" });
  const log = readFileSync(OUTBOX, "utf8");
  const code = [...log.matchAll(/código de assinatura é (\d{6})/g)].pop()[1];
  await api(`/api/p/${sentAcc.latest.token}/accept`, "POST", { challengeId: ch.challengeId, code, consent: true });

  const db = new DatabaseSync(DB);
  const fourDaysAgo = new Date(Date.now() - 4 * 86_400_000).toISOString();
  db.prepare("UPDATE versions SET viewed_at=? WHERE id=?").run(fourDaysAgo, sentView.latest.id);
  db.close();

  return { email: EMAIL, pass: PASS, draftId: pDraft.id, pubToken: sentView.latest.token };
}

async function captureLocale(browser, { email, pass, draftId, pubToken, outDir }) {
  mkdirSync(outDir, { recursive: true });
  const jpg = (page, name, opts = {}) => page.screenshot({ path: resolve(outDir, `${name}.jpg`), type: "jpeg", quality: 84, ...opts });

  async function session(viewport, dsf = 1) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/entrar`);
    await page.fill("#email", email);
    await page.fill("#password", pass);
    await Promise.all([page.waitForURL("**/hoje"), page.click("button.btn-primary")]);
    await page.evaluate(() => document.fonts.ready);
    return { ctx, page };
  }

  const s1 = await session({ width: 1000, height: 640 });
  await s1.page.waitForTimeout(300);
  await jpg(s1.page, "hoje");
  await s1.page.goto(`${BASE}/propostas`, { waitUntil: "networkidle" });
  await s1.page.evaluate(() => document.fonts.ready);
  await jpg(s1.page, "propostas");
  await s1.ctx.close();

  const s2 = await session({ width: 1280, height: 760 });
  await s2.page.goto(`${BASE}/propostas/${draftId}`, { waitUntil: "networkidle" });
  const loadBtn = s2.page.getByTestId("load-pdf-preview");
  if (await loadBtn.isVisible().catch(() => false)) await loadBtn.click();
  await s2.page.waitForFunction(() => document.querySelectorAll("[data-testid=pdf-pages] canvas").length > 0, null, { timeout: 40000 });
  await s2.page.evaluate(() => document.querySelectorAll("[data-testid=pdf-pages] canvas")[1]?.scrollIntoView({ block: "start" }));
  await s2.page.waitForTimeout(400);
  await jpg(s2.page, "editor", { clip: { x: 252, y: 0, width: 1028, height: 700 } });
  await s2.ctx.close();

  const ctxM = await browser.newContext({
    viewport: { width: 390, height: 780 },
    deviceScaleFactor: 2,
    userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36",
  });
  const pm = await ctxM.newPage();
  await pm.goto(`${BASE}/p/${pubToken}`, { waitUntil: "networkidle" });
  await pm.evaluate(() => document.fonts.ready);
  await jpg(pm, "link");
  await ctxM.close();

  for (const [name, widths] of Object.entries(WIDTHS)) {
    makeWebp(outDir, name, widths);
  }
}

try {
  await waitReady();
  execFileSync("node", ["scripts/seed.mjs"], {
    cwd: ROOT,
    env: { ...process.env, BRIO_DB: DB, BASE_URL: BASE, BRIO_OUTBOX: OUTBOX },
    stdio: "pipe",
  });
  const db = new DatabaseSync(DB);
  const ptDraft = db.prepare("SELECT p.id FROM proposals p JOIN versions v ON v.proposal_id=p.id WHERE v.status='rascunho' ORDER BY v.total_cents DESC LIMIT 1").get().id;
  const ptTok = db.prepare("SELECT token FROM versions WHERE status='vista' AND token IS NOT NULL LIMIT 1").get().token;
  db.close();

  const enInfo = await seedEnglish();

  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await captureLocale(browser, { email: "demo@edrin.test", pass: "demo-edrin-2026", draftId: ptDraft, pubToken: ptTok, outDir: resolve(ROOT, "public/landing") });
    console.log("PT-BR captures + webp OK");
    await captureLocale(browser, { ...enInfo, outDir: resolve(ROOT, "public/landing/en") });
    console.log("EN/USD captures + webp OK");
  } finally {
    await browser.close();
  }
} finally {
  srv.kill("SIGTERM");
  for (const f of [DB, `${DB}-wal`, `${DB}-shm`, OUTBOX]) rmSync(f, { force: true });
}

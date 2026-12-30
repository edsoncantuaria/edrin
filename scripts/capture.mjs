// Refaz as capturas reais da landing em PT-BR (R$), EN e ES (US$) + variantes WebP.
// Uso: npm run build && npm run capture
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "@playwright/test";
import { seedDemo } from "./demo-intl.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.CAPTURE_PORT ?? 3230);
const BASE = `http://127.0.0.1:${PORT}`;
const DB = resolve(ROOT, "data/cap-bilingual.db");
const OUTBOX = resolve(ROOT, "data/cap-outbox.log");
const WIDTHS = { editor: [720, 1440], hoje: [640, 1000], propostas: [640, 1000] };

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
    BRIO_LIMIT_ACCESS: "1000",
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

async function captureLocale(browser, { email, pass, draftId, outDir }) {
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

  const s2 = await session({ width: 1440, height: 900 });
  await s2.page.goto(`${BASE}/propostas/${draftId}`, { waitUntil: "networkidle" });
  const loadBtn = s2.page.getByTestId("load-pdf-preview");
  if (await loadBtn.isVisible().catch(() => false)) await loadBtn.click();
  await s2.page.waitForFunction(() => document.querySelectorAll("[data-testid=pdf-pages] canvas").length > 0, null, { timeout: 40000 });
  await s2.page.evaluate(() => document.querySelectorAll("[data-testid=pdf-pages] canvas")[1]?.scrollIntoView({ block: "start" }));
  await s2.page.waitForTimeout(400);
  await jpg(s2.page, "editor");
  await s2.ctx.close();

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
  db.close();

  const server = { base: BASE, db: DB, outbox: OUTBOX };
  const demos = { en: await seedDemo(server, "en"), es: await seedDemo(server, "es") };

  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await captureLocale(browser, { email: "demo@edrin.test", pass: "demo-edrin-2026", draftId: ptDraft, outDir: resolve(ROOT, "public/landing") });
    console.log("PT-BR captures + webp OK");
    for (const [lang, demo] of Object.entries(demos)) {
      await captureLocale(browser, { ...demo, outDir: resolve(ROOT, "public/landing", lang) });
      console.log(`${lang}/USD captures + webp OK`);
    }
  } finally {
    await browser.close();
  }
} finally {
  srv.kill("SIGTERM");
  for (const f of [DB, `${DB}-wal`, `${DB}-shm`, OUTBOX]) rmSync(f, { force: true });
}

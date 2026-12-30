// Gera o conjunto de logo (design/logo e cópias em public/): duas vias sobrepostas com a letra E.
// O wordmark usa Lexend (@fontsource-variable/lexend).
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "design/logo");
const pub = resolve(root, "public");
mkdirSync(out, { recursive: true });

const INK = "#28243D";
const VIA = "#C4B8F5";
const WHITE = "#FFFFFF";
const E = "M16 24h21v6H23v5h11v6H23v5h14v6H16z";

const sheets = (back, front, letter, edge) =>
  `<rect x="14" y="2" width="48" height="48" rx="8" fill="${back}" stroke="${edge}" stroke-width="2"/>` +
  `<rect x="2" y="14" width="48" height="48" rx="8" fill="${front}" stroke="${INK}" stroke-width="2"/>` +
  `<path fill="${letter}" d="${E}"/>`;
const mono =
  `<path fill="none" stroke="currentColor" stroke-width="3" d="M15 13V10a8 8 0 0 1 8-8h31a8 8 0 0 1 8 8v31a8 8 0 0 1-8 8h-3"/>` +
  `<rect x="2" y="14" width="48" height="48" rx="8" fill="none" stroke="currentColor" stroke-width="3"/><path fill="currentColor" d="${E}"/>`;

const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Edrin">${inner}</svg>\n`;
const mark = svg(64, 64, sheets(INK, VIA, INK, VIA));
const markPaper = svg(64, 64, sheets(WHITE, VIA, INK, INK));
const wordmark = (fill) => `<text x="76" y="45" fill="${fill}" font-family="'Lexend Variable','Lexend',system-ui,sans-serif" font-size="36" font-weight="600" letter-spacing="-0.02em">Edrin</text>`;

const files = {
  "mark.svg": mark,
  "mark-paper.svg": markPaper,
  "mark-mono.svg": svg(64, 64, mono),
  "mark-outline.svg": svg(64, 64, mono),
  "favicon.svg": mark,
  "logo.svg": svg(200, 64, sheets(INK, VIA, INK, VIA) + wordmark(INK)),
  "logo-dark.svg": svg(200, 64, sheets(WHITE, VIA, INK, INK) + wordmark(WHITE)),
  "logo-mono.svg": svg(200, 64, mono + wordmark("currentColor")),
};
for (const [n, c] of Object.entries(files)) writeFileSync(resolve(out, n), c);
copyFileSync(resolve(out, "favicon.svg"), resolve(pub, "icon.svg"));
copyFileSync(resolve(out, "mark.svg"), resolve(pub, "mark.svg"));
copyFileSync(resolve(out, "logo.svg"), resolve(pub, "logo.svg"));

// PNGs via navegador
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 1 });
const tmp = mkdtempSync(resolve(tmpdir(), "edrin-logo-"));
const lexend = pathToFileURL(resolve(root, "node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2")).href;

const shot = async (html, w, h, file) => {
  await page.setViewportSize({ width: w, height: h });
  const f = resolve(tmp, "p.html");
  writeFileSync(f, `<html><head><style>@font-face{font-family:'Lexend Variable';font-weight:100 900;src:url(${lexend}) format('woff2');}</style></head><body style="margin:0;background:transparent">${html}</body></html>`);
  await page.goto(pathToFileURL(f).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
};

const inline = (s, w, h) => s.replace("<svg ", `<svg width="${w}" height="${h}" style="display:block" `);
await shot(inline(mark, 32, 32), 32, 32, resolve(pub, "favicon-32.png"));
await shot(inline(mark, 16, 16), 16, 16, resolve(out, "favicon-16.png"));
await shot(inline(mark, 192, 192), 192, 192, resolve(pub, "icon-192.png"));
await shot(inline(mark, 512, 512), 512, 512, resolve(pub, "icon-512.png"));

// apple-touch e maskable: quadrado cheio com a marca na zona segura
const full = (px) => `<div style="width:${px}px;height:${px}px;background:${INK};display:grid;place-items:center">${inline(mark, Math.round(px * 0.62), Math.round(px * 0.62))}</div>`;
await shot(full(180), 180, 180, resolve(pub, "apple-touch-icon.png"));
await shot(full(512), 512, 512, resolve(pub, "icon-maskable-512.png"));
for (const f of ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "favicon-32.png", "apple-touch-icon.png"]) {
  copyFileSync(resolve(pub, f), resolve(out, f));
}

// OG 1280x640
const og = `<div style="width:1280px;height:640px;background:${VIA};font-family:'Lexend Variable',system-ui,sans-serif;color:${INK};display:flex;flex-direction:column;justify-content:space-between;padding:72px 80px;box-sizing:border-box">
  <div style="display:flex;align-items:center;gap:20px">${inline(markPaper, 76, 76)}<span style="font-size:48px;font-weight:600">Edrin</span></div>
  <div style="font-weight:600;font-size:76px;letter-spacing:-0.03em;line-height:1.08;max-width:1000px">Commercial proposals, signed and ready to bill.</div>
  <div style="border-top:3px dashed ${INK};padding-top:24px;font-size:28px">Protected client links, electronic signatures and boleto installments.</div>
</div>`;
await shot(og, 1280, 640, resolve(pub, "og.png"));
copyFileSync(resolve(pub, "og.png"), resolve(out, "og.png"));

await browser.close();
rmSync(tmp, { recursive: true, force: true });
console.log("logo ok");

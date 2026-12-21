// Gera o conjunto de logo (design/logo e cópias em public/) a partir do ícone FileSignature (lucide-react)
// e da fonte DM Sans Variable (@fontsource-variable/dm-sans). Sem SVG artesanal.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FileSignature } from "lucide-react";
import { chromium } from "@playwright/test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "design/logo");
const pub = resolve(root, "public");
mkdirSync(out, { recursive: true });

const tokens = JSON.parse(readFileSync(resolve(root, "design/tokens.json"), "utf8"));
const SLATE = tokens.color.light.field; // #182230
const INK = tokens.color.light.foreground; // #0F1722
const WHITE = "#FFFFFF";
const COBALT = tokens.color.light.primary; // #1D4ED8
const COBALT_LIGHT = tokens.color.light["field-accent"]; // #60A5FA

function lucideInner(color, sw = 2) {
  const raw = renderToStaticMarkup(React.createElement(FileSignature, { color, strokeWidth: sw }));
  const m = raw.match(/<svg[^>]*>([\s\S]*?)<\/svg>/);
  if (!m) throw new Error("Failed to extract FileSignature SVG from lucide-react");
  return m[1].replace(/currentColor/g, color);
}

const svg = (w, h, inner, label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${inner}</svg>\n`;

function badge(bg, fg, bar, x = 4, size = 56, rx = 6, sw = 2) {
  const iconInner = lucideInner(fg, sw);
  const scale = (size * 0.58) / 24;
  const tx = x + (size - 24 * scale) / 2;
  const ty = x + (size - 24 * scale) / 2 - 1;
  return (
    `<rect x="${x}" y="${x}" width="${size}" height="${size}" rx="${rx}" fill="${bg}"/>` +
    `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale.toFixed(4)})" fill="none" stroke="${fg}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${iconInner}</g>` +
    (bar ? `<rect x="${x + 12}" y="${x + size - 6}" width="${size - 24}" height="3" rx="1.5" fill="${bar}"/>` : "")
  );
}

const mark = svg(64, 64, badge(SLATE, WHITE, COBALT_LIGHT), "Edrin");
const markPaper = svg(64, 64, badge(COBALT, WHITE, ""), "Edrin");
const markMono = svg(64, 64, `<g transform="translate(10 10) scale(1.8333)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lucideInner("currentColor", 2)}</g>`, "Edrin");
const markMonoOutline = svg(64, 64, `<rect x="4" y="4" width="56" height="56" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><g transform="translate(15 15) scale(1.4167)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lucideInner("currentColor", 2)}</g>`, "Edrin");
const favicon = svg(64, 64, badge(SLATE, WHITE, COBALT_LIGHT, 2, 60, 6, 2.2), "Edrin");

// Wordmark com DM Sans embutida para README/SVGs
const W = 200;
const wordmark = (fill) => `<text x="74" y="44" fill="${fill}" font-family="'DM Sans Variable','DM Sans',system-ui,sans-serif" font-size="36" font-weight="600" letter-spacing="-0.03em">Edrin</text>`;
const logo = svg(W, 64, badge(SLATE, WHITE, COBALT_LIGHT) + wordmark(INK), "Edrin");
const logoDark = svg(W, 64, badge(COBALT, WHITE, "") + wordmark(WHITE), "Edrin");
const logoMono = svg(W, 64, `<rect x="4" y="4" width="56" height="56" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><g transform="translate(15 15) scale(1.4167)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lucideInner("currentColor", 2)}</g>${wordmark("currentColor")}`, "Edrin");

const files = {
  "mark.svg": mark,
  "mark-paper.svg": markPaper,
  "mark-mono.svg": markMono,
  "mark-outline.svg": markMonoOutline,
  "favicon.svg": favicon,
  "logo.svg": logo,
  "logo-dark.svg": logoDark,
  "logo-mono.svg": logoMono,
};
for (const [n, c] of Object.entries(files)) writeFileSync(resolve(out, n), c);
copyFileSync(resolve(out, "favicon.svg"), resolve(pub, "icon.svg"));
copyFileSync(resolve(out, "mark.svg"), resolve(pub, "mark.svg"));
copyFileSync(resolve(out, "logo.svg"), resolve(pub, "logo.svg"));

// PNGs via navegador
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 1 });
const tmp = mkdtempSync(resolve(tmpdir(), "edrin-logo-"));
const dmSansUrl = pathToFileURL(resolve(root, "node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2")).href;

const shot = async (html, w, h, file) => {
  await page.setViewportSize({ width: w, height: h });
  const f = resolve(tmp, "p.html");
  writeFileSync(f, `<html><head><style>@font-face{font-family:'DM Sans Variable';font-weight:100 900;src:url(${dmSansUrl}) format('woff2');}</style></head><body style="margin:0;background:transparent">${html}</body></html>`);
  await page.goto(pathToFileURL(f).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
};

const inline = (s, w, h) => s.replace("<svg ", `<svg width="${w}" height="${h}" style="display:block" `);
await shot(inline(favicon, 32, 32), 32, 32, resolve(pub, "favicon-32.png"));
await shot(inline(favicon, 16, 16), 16, 16, resolve(out, "favicon-16.png"));
await shot(inline(mark, 192, 192), 192, 192, resolve(pub, "icon-192.png"));
await shot(inline(mark, 512, 512), 512, 512, resolve(pub, "icon-512.png"));

// apple-touch & maskable: quadrado cheio ardósia com ícone central na zona segura (~60%)
const full = (px) => `<div style="width:${px}px;height:${px}px;background:${SLATE};display:grid;place-items:center"><div style="width:${Math.round(px * 0.62)}px;height:${Math.round(px * 0.62)}px">${inline(mark, Math.round(px * 0.62), Math.round(px * 0.62))}</div></div>`;
await shot(full(180), 180, 180, resolve(pub, "apple-touch-icon.png"));
await shot(full(512), 512, 512, resolve(pub, "icon-maskable-512.png"));
for (const f of ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "favicon-32.png", "apple-touch-icon.png"]) {
  copyFileSync(resolve(pub, f), resolve(out, f));
}

// OG 1280x640
const og = `<div style="width:1280px;height:640px;background:${SLATE};font-family:'DM Sans Variable',system-ui,sans-serif;color:${WHITE};display:flex;flex-direction:column;justify-content:space-between;padding:72px 80px;box-sizing:border-box;border-top:8px solid ${COBALT}">
  <div style="display:flex;align-items:center;gap:20px">${inline(markPaper, 76, 76)}<span style="font-size:48px;font-weight:600;letter-spacing:-0.03em">Edrin</span></div>
  <div>
    <div style="font-weight:600;font-size:74px;letter-spacing:-0.035em;line-height:1.02;max-width:980px">Proposta A4, link do cliente e cobrança no mesmo fluxo.</div>
    <div style="font-size:28px;color:#94A3B8;margin-top:20px">Versões travadas, assinatura eletrônica avançada e parcelas em boleto.</div>
  </div>
</div>`;
await shot(og, 1280, 640, resolve(pub, "og.png"));
copyFileSync(resolve(pub, "og.png"), resolve(out, "og.png"));

await browser.close();
rmSync(tmp, { recursive: true, force: true });
console.log("logo ok");

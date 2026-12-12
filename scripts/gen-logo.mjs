// Gera o conjunto de logo (design/logo e cópias em public/) a partir do símbolo e da fonte.
// Texto vira contorno (fontkit), então os SVGs não dependem de fonte instalada.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as fontkit from "fontkit";
import { chromium } from "@playwright/test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "design/logo");
const pub = resolve(root, "public");
mkdirSync(out, { recursive: true });

const tokens = JSON.parse(readFileSync(resolve(root, "design/tokens.json"), "utf8"));
const INK = tokens.color.light.field; // campo de tinta
const PAPER = tokens.color.light.paper;
const RED = tokens.color.light.primary; // vermelho de revisão (fundo claro)
const RED_ON_INK = tokens.color.light["field-accent"]; // o mesmo vermelho, legível sobre a tinta

const font = fontkit.openSync(resolve(root, "public/fonts/hanken-grotesk-latin-800-normal.woff"));

/** Contorno do texto em unidades de saída; devolve { d, width }. */
function textPath(text, size, tracking = -0.025) {
  const run = font.layout(text);
  const k = size / font.unitsPerEm;
  let x = 0;
  let d = "";
  run.glyphs.forEach((g, i) => {
    const p = g.path.toFunction ? null : null; // (compat)
    void p;
    const cmds = g.path.commands;
    const fx = (v) => +(x + v * k).toFixed(2);
    const fy = (v) => +(-v * k).toFixed(2);
    for (const c of cmds) {
      const a = c.args;
      if (c.command === "moveTo") d += `M${fx(a[0])} ${fy(a[1])}`;
      else if (c.command === "lineTo") d += `L${fx(a[0])} ${fy(a[1])}`;
      else if (c.command === "quadraticCurveTo") d += `Q${fx(a[0])} ${fy(a[1])} ${fx(a[2])} ${fy(a[3])}`;
      else if (c.command === "bezierCurveTo") d += `C${fx(a[0])} ${fy(a[1])} ${fx(a[2])} ${fy(a[3])} ${fx(a[4])} ${fy(a[5])}`;
      else if (c.command === "closePath") d += "Z";
    }
    x += run.positions[i].xAdvance * k + tracking * size;
  });
  return { d, width: x - tracking * size };
}

// Símbolo: "E" feito de três linhas de texto (a do meio mais curta) sobre o filete vermelho de revisão.
const eShape = (fg, red) =>
  `<path d="M19 16h26M19 29h18M19 42h26" fill="none" stroke="${fg}" stroke-width="6" stroke-linecap="butt"/>` +
  `<path d="M22 13v32" fill="none" stroke="${fg}" stroke-width="6"/>` +
  `<path d="M19 53.5h26" fill="none" stroke="${red}" stroke-width="3.5" stroke-linecap="butt"/>`;
const tile = (x, size, fill) => `<rect x="${x}" y="${x}" width="${size}" height="${size}" rx="8" fill="${fill}"/>`;

const svg = (w, h, inner, label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${inner}</svg>\n`;

const mark = svg(64, 64, tile(4, 56, INK) + eShape(PAPER, RED_ON_INK), "Edrin");
const markPaper = svg(64, 64, tile(4, 56, PAPER) + eShape(INK, RED), "Edrin");
const markMono = svg(64, 64, eShape("currentColor", "currentColor"), "Edrin");
const markMonoOutline = svg(64, 64, `<rect x="4" y="4" width="56" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="3"/>${eShape("currentColor", "currentColor")}`, "Edrin");
// favicon: traços mais grossos e sem o filete, que borra em 16 px
const favicon = svg(64, 64, tile(2, 60, INK) + `<path d="M14 14h34M14 32h24M14 50h34M17 9v46" fill="none" stroke="${PAPER}" stroke-width="9"/>`, "Edrin");

// versão com nome: símbolo 64 + wordmark
const SIZE = 40;
const wm = textPath("Edrin", SIZE);
const gap = 12;
const W = Math.ceil(64 + gap + wm.width + 4);
const wordmark = (fill) => `<g transform="translate(${64 + gap} 45)"><path d="${wm.d}" fill="${fill}"/></g>`;
const logo = svg(W, 64, tile(4, 56, INK) + eShape(PAPER, RED_ON_INK) + wordmark(INK), "Edrin");
const logoDark = svg(W, 64, tile(4, 56, PAPER) + eShape(INK, RED) + wordmark(PAPER), "Edrin");
const logoMono = svg(W, 64, `<rect x="4" y="4" width="56" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="3"/>${eShape("currentColor", "currentColor")}${wordmark("currentColor")}`, "Edrin");

const files = { "mark.svg": mark, "mark-paper.svg": markPaper, "mark-mono.svg": markMono, "mark-outline.svg": markMonoOutline, "favicon.svg": favicon, "logo.svg": logo, "logo-dark.svg": logoDark, "logo-mono.svg": logoMono };
for (const [n, c] of Object.entries(files)) writeFileSync(resolve(out, n), c);
copyFileSync(resolve(out, "favicon.svg"), resolve(pub, "icon.svg"));
copyFileSync(resolve(out, "mark.svg"), resolve(pub, "mark.svg"));
copyFileSync(resolve(out, "logo.svg"), resolve(pub, "logo.svg"));

// PNGs via navegador
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 1 });
const tmp = mkdtempSync(resolve(tmpdir(), "edrin-logo-"));
const shot = async (html, w, h, file) => {
  await page.setViewportSize({ width: w, height: h });
  // goto num arquivo (não setContent): file:// de fonte só carrega a partir de uma página file://
  const f = resolve(tmp, "p.html");
  writeFileSync(f, `<html><body style="margin:0;background:transparent">${html}</body></html>`);
  await page.goto(pathToFileURL(f).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
};
const inline = (s, w, h) => s.replace("<svg ", `<svg width="${w}" height="${h}" style="display:block" `);
await shot(inline(favicon, 32, 32), 32, 32, resolve(pub, "favicon-32.png"));
await shot(inline(favicon, 16, 16), 16, 16, resolve(out, "favicon-16.png"));
await shot(inline(mark, 192, 192), 192, 192, resolve(pub, "icon-192.png"));
await shot(inline(mark, 512, 512), 512, 512, resolve(pub, "icon-512.png"));
// apple-touch: sem transparência (iOS preenche de preto), quadrado cheio
const full = (px) => `<div style="width:${px}px;height:${px}px;background:${INK};display:grid;place-items:center"><svg width="${Math.round(px * 0.62)}" height="${Math.round(px * 0.62)}" viewBox="14 10 36 48">${eShape(PAPER, RED_ON_INK)}</svg></div>`;
await shot(full(180), 180, 180, resolve(pub, "apple-touch-icon.png"));
await shot(full(512), 512, 512, resolve(pub, "icon-maskable-512.png")); // zona segura: símbolo ocupa ~62%
for (const f of ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "favicon-32.png", "apple-touch-icon.png"]) copyFileSync(resolve(pub, f), resolve(out, f));

// OG 1280x640
const fontUrl = pathToFileURL(resolve(pub, "fonts/hanken-grotesk-latin-800-normal.woff2")).href;
const font4 = pathToFileURL(resolve(pub, "fonts/hanken-grotesk-latin-400-normal.woff2")).href;
const og = `<style>@font-face{font-family:H;font-weight:800;src:url(${fontUrl})}@font-face{font-family:H;font-weight:400;src:url(${font4})}</style>
<div style="width:1280px;height:640px;background:${INK};font-family:H;color:${PAPER};display:flex;flex-direction:column;justify-content:space-between;padding:72px 80px;box-sizing:border-box;border-top:10px solid ${RED_ON_INK}">
  <div>${inline(logoDark, Math.round(W * 2), 128)}</div>
  <div><div style="font-weight:800;font-size:84px;letter-spacing:-0.045em;line-height:0.98;max-width:980px">Proposta bem feita, do envio ao aceite.</div>
  <div style="font-size:30px;color:#B5AD98;margin-top:22px">Link para o cliente, versões, histórico e PDF em PT e EN.</div></div></div>`;
await shot(og, 1280, 640, resolve(pub, "og.png"));
copyFileSync(resolve(pub, "og.png"), resolve(out, "og.png"));
await browser.close();
rmSync(tmp, { recursive: true, force: true });
console.log("logo ok");

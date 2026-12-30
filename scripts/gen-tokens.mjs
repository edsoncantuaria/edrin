// Gera src/app/tokens.css e src/lib/pdf/tokens.ts a partir de design/tokens.json.
// Com --check, só compara e sai com código 1 se os arquivos estiverem fora de sincronia.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const t = JSON.parse(readFileSync(resolve(root, "design/tokens.json"), "utf8"));
const vars = (o) => Object.entries(o).map(([k, v]) => `  --${k}: ${v};`).join("\n");

const css = `/* GERADO por scripts/gen-tokens.mjs a partir de design/tokens.json. Não edite. */
:root {
${vars(t.color.light)}
${[["r", t.radius], ["sombra", t.shadow], ["f", t.font], ["ease", t.ease]].flatMap(([p, o]) => Object.entries(o).map(([k, v]) => `  --${p}-${k}: ${v};`)).join("\n")}
  color-scheme: light;
}
:root[data-theme="dark"] {
${vars(t.color.dark)}
  color-scheme: dark;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
${vars(t.color.dark).replace(/^/gm, "  ")}
    color-scheme: dark;
  }
}
`;

const ts = `// GERADO por scripts/gen-tokens.mjs a partir de design/tokens.json. Não edite.
export const palettes = ${JSON.stringify(t.pdf, null, 2)} as const;
export type PaletteName = keyof typeof palettes;
export const brand = ${JSON.stringify({ primary: t.color.light.acento, ink: t.color.light.tinta }, null, 2)} as const;
`;

const outs = [
  [resolve(root, "src/app/tokens.css"), css],
  [resolve(root, "src/lib/pdf/tokens.ts"), ts],
];
const check = process.argv.includes("--check");
let bad = 0;
for (const [file, content] of outs) {
  if (check) {
    if (!existsSync(file) || readFileSync(file, "utf8") !== content) { console.error(`fora de sincronia: ${file}`); bad = 1; }
  } else writeFileSync(file, content);
}
if (check && !bad) console.log("tokens ok");
process.exit(bad);

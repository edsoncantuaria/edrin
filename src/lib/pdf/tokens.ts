// GERADO por scripts/gen-tokens.mjs a partir de design/tokens.json. Não edite.
export const palettes = {
  "papel": {
    "page": "#FAF7EF",
    "ink": "#14110D",
    "muted": "#5A5244",
    "line": "#CFC7B1",
    "accent": "#C8281E",
    "accentInk": "#FFF8EE",
    "cover": "#FAF7EF",
    "coverInk": "#14110D"
  },
  "tinta": {
    "page": "#FAF7EF",
    "ink": "#14110D",
    "muted": "#5A5244",
    "line": "#CFC7B1",
    "accent": "#F0584A",
    "accentInk": "#14110D",
    "cover": "#14110D",
    "coverInk": "#ECE6D6"
  }
} as const;
export type PaletteName = keyof typeof palettes;
export const brand = {
  "primary": "#C8281E",
  "ink": "#14110D"
} as const;

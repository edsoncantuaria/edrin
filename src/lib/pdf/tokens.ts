// GERADO por scripts/gen-tokens.mjs a partir de design/tokens.json. Não edite.
export const palettes = {
  "papel": {
    "page": "#FFFFFF",
    "ink": "#28243D",
    "muted": "#4E4A60",
    "line": "#DDDBE6",
    "accent": "#28243D",
    "accentInk": "#FFFFFF",
    "cover": "#F1EDFF",
    "coverInk": "#28243D"
  },
  "tinta": {
    "page": "#FFFFFF",
    "ink": "#28243D",
    "muted": "#4E4A60",
    "line": "#DDDBE6",
    "accent": "#493A91",
    "accentInk": "#FFFFFF",
    "cover": "#28243D",
    "coverInk": "#FFFFFF"
  },
  "legado-papel": {
    "page": "#FFFFFF",
    "ink": "#0F1722",
    "muted": "#475569",
    "line": "#D5DCE6",
    "accent": "#1D4ED8",
    "accentInk": "#FFFFFF",
    "cover": "#EEF1F5",
    "coverInk": "#0F1722"
  },
  "legado-tinta": {
    "page": "#FFFFFF",
    "ink": "#0F1722",
    "muted": "#475569",
    "line": "#D5DCE6",
    "accent": "#1D4ED8",
    "accentInk": "#FFFFFF",
    "cover": "#182230",
    "coverInk": "#F1F5F9"
  }
} as const;
export type PaletteName = keyof typeof palettes;
export const brand = {
  "primary": "#28243D",
  "ink": "#28243D"
} as const;

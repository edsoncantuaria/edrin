import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Edrin",
    short_name: "Edrin",
    description: "Propostas comerciais em PDF A4, link do cliente, versões e cobrança por boleto.",
    start_url: "/hoje",
    scope: "/",
    display: "standalone",
    background_color: "#EEF1F5",
    theme_color: "#182230",
    lang: "pt-BR",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

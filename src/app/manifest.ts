import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Edrin",
    short_name: "Edrin",
    description: "Propostas comerciais em PDF, com link para o cliente, versões e histórico.",
    start_url: "/hoje",
    scope: "/",
    display: "standalone",
    background_color: "#14110D",
    theme_color: "#14110D",
    lang: "pt-BR",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

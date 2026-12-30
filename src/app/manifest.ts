import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Edrin",
    short_name: "Edrin",
    description: "Commercial proposals, protected client links, signatures and installment tracking.",
    start_url: "/hoje",
    scope: "/",
    display: "standalone",
    background_color: "#F4F4F8",
    theme_color: "#28243D",
    lang: "en",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

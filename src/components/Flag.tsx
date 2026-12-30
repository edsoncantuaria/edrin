import type { Locale } from "@/lib/types";

/**
 * Bandeira do idioma: SVG oficial do conjunto flag-icons (lipis, MIT, formato 4x3),
 * embutido em public/flags (br.svg, us.svg, es.svg) — sem CDN, sem emoji, sem imagem externa.
 */
const FILES: Record<Locale, string> = { en: "/flags/us.svg", "pt-BR": "/flags/br.svg", es: "/flags/es.svg" };

export function Flag({ locale }: { locale: Locale }) {
  return (
    <img
      src={FILES[locale]}
      alt=""
      aria-hidden="true"
      width={20}
      height={15}
      className="flag"
      draggable={false}
    />
  );
}

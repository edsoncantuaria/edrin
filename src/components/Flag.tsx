import type { Locale } from "@/lib/types";

/**
 * Bandeira do idioma: SVG oficial do conjunto flag-icons (lipis, MIT, formato 4x3),
 * embutido em public/flags (br.svg, us.svg) — sem CDN, sem emoji, sem imagem externa.
 */
export function Flag({ locale }: { locale: Locale }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG local de 20x15, sem otimizador
    <img
      src={locale === "pt-BR" ? "/flags/br.svg" : "/flags/us.svg"}
      alt=""
      aria-hidden="true"
      width={20}
      height={15}
      className="flag"
      draggable={false}
    />
  );
}

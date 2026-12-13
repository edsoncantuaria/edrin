/** Símbolo do Edrin: "E" de três linhas de texto sobre o filete vermelho de revisão. Espelha design/logo/mark.svg (tone "ink") e mark-paper.svg (tone "paper", para fundo escuro). */
export function Mark({ size = 30, tone = "ink" }: { size?: number; tone?: "ink" | "paper" }) {
  const paper = tone === "paper";
  const tile = "#1A1D21";
  const letter = "#FFFFFF";
  const rule = "#C0453B";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect x="4" y="4" width="56" height="56" rx="6" fill={tile} />
      <path d="M19 16h26M19 29h18M19 42h26" fill="none" stroke={letter} strokeWidth="6" />
      <path d="M22 13v32" fill="none" stroke={letter} strokeWidth="6" />
      <path d="M19 53.5h26" fill="none" stroke={rule} strokeWidth="3.5" />
    </svg>
  );
}

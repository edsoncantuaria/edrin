/** Símbolo do Edrin: "E" de três linhas de texto sobre o filete vermelho de revisão. Espelha design/logo/mark.svg (tone "ink") e mark-paper.svg (tone "paper", para fundo escuro). */
export function Mark({ size = 30, tone = "ink" }: { size?: number; tone?: "ink" | "paper" }) {
  const paper = tone === "paper";
  const tile = paper ? "#ECE6D6" : "#14110D";
  const letter = paper ? "#14110D" : "#ECE6D6";
  const rule = paper ? "#C8281E" : "#F0584A";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect x="4" y="4" width="56" height="56" rx="8" fill={tile} />
      <path d="M19 16h26M19 29h18M19 42h26" fill="none" stroke={letter} strokeWidth="6" />
      <path d="M22 13v32" fill="none" stroke={letter} strokeWidth="6" />
      <path d="M19 53.5h26" fill="none" stroke={rule} strokeWidth="3.5" />
    </svg>
  );
}

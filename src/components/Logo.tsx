import { FileSignature } from "lucide-react";

/** Selo de marca do Edrin: ícone FileSignature (lucide-react) em quadrado ardósia/cobalto, raio 6px. */
export function Mark({ size = 28, tone = "ink" }: { size?: number; tone?: "ink" | "paper" }) {
  const onField = tone === "paper";
  const iconSize = Math.max(14, Math.round(size * 0.6));
  return (
    <span
      className={`brand-mark${onField ? " on-dark" : ""}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <FileSignature size={iconSize} strokeWidth={2} />
    </span>
  );
}

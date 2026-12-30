/** Marca do Edrin: duas vias sobrepostas, com a letra E na via da frente. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect x="14" y="2" width="48" height="48" rx="8" fill="#28243D" stroke="#C4B8F5" strokeWidth="2" />
      <rect x="2" y="14" width="48" height="48" rx="8" fill="#C4B8F5" stroke="#28243D" strokeWidth="2" />
      <path fill="#28243D" d="M16 24h21v6H23v5h11v6H23v5h14v6H16z" />
    </svg>
  );
}

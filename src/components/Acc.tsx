"use client";
import { ChevronDown } from "lucide-react";

/** Seção recolhível (details nativo: teclado e leitor de tela funcionam sem JavaScript). */
export function Acc({ id, title, hint, open = false, onToggle, children }: { id: string; title: string; hint?: string; open?: boolean; onToggle?: (id: string, open: boolean) => void; children: React.ReactNode }) {
  return (
    <details className="acc" open={open} id={id} onToggle={(e) => onToggle?.(id, e.currentTarget.open)}>
      <summary><h2>{title}</h2>{hint && <span className="acc-hint">{hint}</span>}<ChevronDown className="chev" aria-hidden="true" /></summary>
      <div className="acc-body">{children}</div>
    </details>
  );
}

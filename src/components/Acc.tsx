"use client";
import { useState } from "react";
import { ChevronDown } from "@/components/Icon";

/** Seção recolhível própria (disclosure acessível com button + aria-expanded, sem <details> nativo). */
export function Acc({
  id,
  title,
  hint,
  open: openProp,
  onToggle,
  className,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  open?: boolean;
  onToggle?: (id: string, open: boolean) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const controlled = onToggle !== undefined;
  const [innerOpen, setInnerOpen] = useState(Boolean(openProp));
  const isOpen = controlled ? Boolean(openProp) : innerOpen;
  const bodyId = `${id}-body`;

  function toggle() {
    const next = !isOpen;
    if (!controlled) setInnerOpen(next);
    onToggle?.(id, next);
  }

  return (
    <section className={`acc${className ? ` ${className}` : ""}`} id={id} data-open={isOpen ? "true" : "false"}>
      <button
        type="button"
        className="acc-head"
        aria-expanded={isOpen}
        aria-controls={bodyId}
        onClick={toggle}
      >
        <span className="acc-title">{title}</span>
        {hint ? <span className="acc-hint">{hint}</span> : null}
        <ChevronDown className="chev" aria-hidden="true" />
      </button>
      {isOpen && (
        <div id={bodyId} className="acc-body">
          {children}
        </div>
      )}
    </section>
  );
}

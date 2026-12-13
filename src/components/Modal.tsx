"use client";
import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

/** Diálogo modal reutilizável para criação e edição (sem UI nativa). */
export function Modal({
  open,
  title,
  closeLabel,
  onClose,
  wide = false,
  children,
}: {
  open: boolean;
  title: string;
  closeLabel: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const id = requestAnimationFrame(() => {
      const first = boxRef.current?.querySelector<HTMLElement>("input:not([type=hidden]), textarea, button.sel-btn, button");
      first?.focus();
    });
    return () => {
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(id);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div
        ref={boxRef}
        className={`card stack modal-box${wide ? " modal-wide" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id={titleId} style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="btn btn-sm btn-ghost" aria-label={closeLabel} onClick={onClose} style={{ padding: "0 8px" }}>
            <X aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

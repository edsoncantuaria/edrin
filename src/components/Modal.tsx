"use client";
import { useId } from "react";
import { useDialog } from "./useDialog";
import { X } from "@/components/Icon";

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
  const boxRef = useDialog<HTMLDivElement>(open, onClose);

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
        className={`modal-box${wide ? " modal-wide" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn" aria-label={closeLabel} onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="modal-body stack">{children}</div>
      </div>
    </div>
  );
}

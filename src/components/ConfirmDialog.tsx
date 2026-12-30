"use client";
import { useId } from "react";
import { useDialog } from "./useDialog";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const id = useId();
  const box = useDialog<HTMLDivElement>(open, () => { if (!busy) onCancel(); });

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={`${id}-t`}
      aria-describedby={`${id}-d`}
      onClick={() => { if (!busy) onCancel(); }}
    >
      <div ref={box} className="modal-box modal-confirm stack" onClick={(e) => e.stopPropagation()}>
        <h2 id={`${id}-t`}>{title}</h2>
        <p id={`${id}-d`} className="muted">{message}</p>
        <div className="modal-foot">
          <button data-autofocus type="button" className="btn btn-ghost" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
            disabled={busy}
            onClick={() => { void onConfirm(); }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

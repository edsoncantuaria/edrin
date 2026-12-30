"use client";
import { useEffect } from "react";
import Link from "next/link";
import { X } from "@/components/Icon";

export type ToastState = {
  message: string;
  tone?: "ok" | "err";
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
} | null;

/** Toast acionável: feedback de operação com próximo passo clicável opcional. */
export function Toast({
  toast,
  closeLabel,
  onClose,
  durationMs = 4000,
}: {
  toast: ToastState;
  closeLabel: string;
  onClose: () => void;
  durationMs?: number;
}) {
  useEffect(() => {
    if (!toast || toast.tone === "err") return; // erro fica até ser fechado
    const id = setTimeout(onClose, durationMs);
    return () => clearTimeout(id);
  }, [toast, durationMs, onClose]);

  if (!toast) return null;

  return (
    <div className={`toast${toast.tone === "err" ? " toast-err" : ""}`} role={toast.tone === "err" ? "alert" : "status"} aria-live="polite">
      <span className="toast-msg">{toast.message}</span>
      {toast.actionLabel && toast.actionHref && (
        <Link className="toast-act" href={toast.actionHref} onClick={onClose}>{toast.actionLabel}</Link>
      )}
      {toast.actionLabel && toast.onAction && !toast.actionHref && (
        <button type="button" className="toast-act" onClick={() => { toast.onAction?.(); onClose(); }}>{toast.actionLabel}</button>
      )}
      <button type="button" className="toast-x" aria-label={closeLabel} onClick={onClose}>
        <X aria-hidden="true" />
      </button>
    </div>
  );
}

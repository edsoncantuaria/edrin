"use client";
import { useEffect, useRef } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** Camadas abertas, de baixo para cima: Esc e Tab só valem para a do topo. */
const layers: symbol[] = [];

/** Comportamento de diálogo: foco preso, Esc, fundo travado e foco devolvido a quem abriu. */
export function useDialog<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    if (!open) return;
    const id = Symbol();
    layers.push(id);
    const opener = document.activeElement as HTMLElement | null;
    document.documentElement.classList.add("locked");
    const items = () => [...(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((el) => el.offsetParent !== null);
    const frame = requestAnimationFrame(() => {
      if (ref.current?.contains(document.activeElement)) return;
      const all = items();
      (ref.current?.querySelector<HTMLElement>("[data-autofocus]") ?? all.find((el) => el.matches("input, textarea, .sel-btn")) ?? all[0])?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (layers.at(-1) !== id) return;
      if (e.key === "Escape") {
        if (e.defaultPrevented) return;
        e.preventDefault();
        close.current();
      } else if (e.key === "Tab") {
        const all = items();
        if (all.length === 0) return;
        const first = all[0];
        const last = all[all.length - 1];
        const outside = !ref.current?.contains(document.activeElement);
        if (e.shiftKey && (outside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (outside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      layers.splice(layers.indexOf(id), 1);
      if (layers.length === 0) document.documentElement.classList.remove("locked");
      if (opener?.isConnected) opener.focus();
    };
  }, [open]);

  return ref;
}

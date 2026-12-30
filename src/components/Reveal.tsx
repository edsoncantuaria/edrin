"use client";
import { useEffect, useRef } from "react";

/** Entrada única da seção ao chegar na tela; sem JS ou com movimento reduzido ela já nasce visível. */
export function Reveal({ children, ...rest }: React.ComponentProps<"section">) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add("reveal");
    const watcher = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      el.classList.add("revealed");
      watcher.disconnect();
    });
    watcher.observe(el);
    return () => { watcher.disconnect(); el.classList.remove("reveal", "revealed"); };
  }, []);
  return <section ref={ref} {...rest}>{children}</section>;
}

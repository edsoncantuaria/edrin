"use client";
import { useState } from "react";
import { Minus, Plus } from "@/components/Icon";

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="faq">
      {items.map((item, i) => (
        <div key={item.q} className="faq-item">
          <h3>
            <button type="button" className="faq-q" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => setOpen(open === i ? null : i)}>
              <span>{item.q}</span>
              {open === i ? <Minus /> : <Plus />}
            </button>
          </h3>
          <div id={`faq-${i}`} className="faq-a" hidden={open !== i}><p>{item.a}</p></div>
        </div>
      ))}
    </div>
  );
}

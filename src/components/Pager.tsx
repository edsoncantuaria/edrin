import Link from "next/link";

export const PAGE_SIZE = 20;

/** Paginação por URL (servidor): preserva os outros parâmetros e nunca carrega mais que uma página. */
export function Pager({ base, params, page, total, size = PAGE_SIZE, labels }: { base: string; params: Record<string, string | undefined>; page: number; total: number; size?: number; labels: { nav: string; prev: string; next: string; of: (from: number, to: number, total: number) => string } }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total <= size) return total > 0 ? <p className="pager"><span>{labels.of(1, total, total)}</span></p> : null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  const from = (page - 1) * size + 1;
  return (
    <nav className="pager" aria-label={labels.nav}>
      <span className="num">{labels.of(from, Math.min(total, page * size), total)}</span>
      <span className="btns">
        {page > 1 ? <Link className="btn btn-sm" href={href(page - 1)} rel="prev">{labels.prev}</Link> : <span className="btn btn-sm" aria-disabled="true">{labels.prev}</span>}
        {page < pages ? <Link className="btn btn-sm" href={href(page + 1)} rel="next">{labels.next}</Link> : <span className="btn btn-sm" aria-disabled="true">{labels.next}</span>}
      </span>
    </nav>
  );
}

export const pageParam = (v: string | undefined) => Math.max(1, Math.min(10_000, Number.parseInt(v ?? "1", 10) || 1));

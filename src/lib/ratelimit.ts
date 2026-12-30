// Janela deslizante em memória. Vale para uma instância só (limite declarado em docs/decisoes.md).
const buckets = new Map<string, number[]>();

export function hit(key: string, limit: number, windowMs: number, at = Date.now()): boolean {
  const arr = (buckets.get(key) ?? []).filter((t) => at - t < windowMs);
  if (arr.length >= limit) {
    buckets.set(key, arr);
    return false;
  }
  arr.push(at);
  buckets.set(key, arr);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (!v.some((t) => at - t < windowMs)) buckets.delete(k);
  return true;
}

export function resetLimits(): void {
  buckets.clear();
}

export const limits = {
  login: () => Number(process.env.BRIO_LIMIT_LOGIN ?? 10),
  signup: () => Number(process.env.BRIO_LIMIT_SIGNUP ?? 10),
  accessPerIp: () => Number(process.env.BRIO_LIMIT_ACCESS ?? 10),
  publicLink: () => Number(process.env.BRIO_LIMIT_PUBLIC ?? 120),
};

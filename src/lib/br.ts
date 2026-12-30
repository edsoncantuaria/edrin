/** CPF e CNPJ: normalização, validação dos dígitos verificadores e máscara. */
export const digits = (s: string): string => s.replace(/\D+/g, "");

export function isCpf(raw: string): boolean {
  const d = digits(raw);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const n of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(d[i]) * (n + 1 - i);
    const dv = ((sum * 10) % 11) % 10;
    if (dv !== Number(d[n])) return false;
  }
  return true;
}

export function isCnpj(raw: string): boolean {
  const d = digits(raw);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  for (const n of [12, 13]) {
    const w = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(d[i]) * w[i];
    const r = sum % 11;
    if ((r < 2 ? 0 : 11 - r) !== Number(d[n])) return false;
  }
  return true;
}

export const isTaxId = (raw: string): boolean => isCpf(raw) || isCnpj(raw);

export function formatTaxId(raw: string): string {
  const d = digits(raw);
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return raw;
}

/** Máscara para exibição pública: mostra só o miolo (CPF 123.***.***-45 vira ***.456.789-**). */
export function maskTaxId(raw: string): string {
  const d = digits(raw);
  if (d.length === 11) return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
  if (d.length === 14) return `**.${d.slice(2, 5)}.${d.slice(5, 8)}/****-**`;
  return "";
}

export function maskEmail(e: string): string {
  const [u, d] = e.split("@");
  if (!d) return "";
  return `${u.slice(0, 2)}${"*".repeat(Math.max(1, u.length - 2))}@${d}`;
}

/** Telefone brasileiro formatado; número internacional (com +) fica como foi digitado. */
export function formatPhone(raw: string): string {
  const v = raw.trim();
  if (v.startsWith("+")) return v;
  const d = digits(v);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return v;
}

/** Vazio ou de 8 a 15 dígitos, com os separadores usuais. */
export const isPhone = (raw: string): boolean => !raw.trim() || (/^\+?[\d\s().-]+$/.test(raw.trim()) && digits(raw).length >= 8 && digits(raw).length <= 15);

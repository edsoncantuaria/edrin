import { isIP } from "node:net";

const valid = (v: string | null | undefined): string | null => {
  const s = v?.trim();
  return s && isIP(s) ? s : null;
};

/** IP do visitante: cabeçalho da Cloudflare; senão, o último item válido de x-forwarded-for (o que o proxy acrescentou). */
export function pickIp(cf: string | null, forwarded: string | null): string {
  const fromProxy = (forwarded ?? "").split(",").reverse().map(valid).find(Boolean);
  return valid(cf) ?? fromProxy ?? "local";
}

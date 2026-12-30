// O lado do cliente para os scripts de demonstração: confirma o acesso ao link com o código gravado no log de e-mail.
import { readFileSync } from "node:fs";

const UA = "Mozilla/5.0 (X11; Linux x86_64) Chrome/130 Safari/537.36";
const lastCode = (outbox, pattern) => [...readFileSync(outbox, "utf8").matchAll(pattern)].pop()?.[1];

export async function clientSession(base, token, outbox) {
  let cookie = "";
  async function send(path, method, body) {
    const res = await fetch(base + path, {
      method, redirect: "manual",
      headers: { "Content-Type": "application/json", "User-Agent": UA, Origin: base, ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie();
    if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${await res.text()}`);
    return res;
  }
  const api = async (action, body, method = "POST") => (await send(`/api/p/${token}/${action}`, method, body)).json();
  await api("access");
  await api("access", { code: lastCode(outbox, /(?:código de acesso é|access code is|código de acceso es) (\d{6})/g) }, "PUT");
  return {
    open: () => send(`/p/${token}`, "GET"),
    api,
    async sign(name, document) {
      const { challengeId } = await api("code", { name, document });
      const code = lastCode(outbox, /(?:código de assinatura é|signing code is|código de firma es) (\d{6})/g);
      await api("accept", { challengeId, code, consent: true });
    },
  };
}

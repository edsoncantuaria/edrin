import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { AppError } from "@/lib/service/errors";

export type Mail = { to: string; subject: string; text: string };
export const outbox: Mail[] = [];

/** Há um servidor SMTP configurado (BRIO_SMTP_URL, por exemplo smtps://usuario:senha@smtp.exemplo.com:465). */
export const smtpConfigured = (): boolean => !!process.env.BRIO_SMTP_URL;

/** Em produção, sem SMTP o e-mail não chega a ninguém. Só se aceita o log quando BRIO_MAIL_LOG=1 (demonstração e testes). */
export function assertCanDeliver(): void {
  if (smtpConfigured() || process.env.NODE_ENV !== "production" || process.env.BRIO_MAIL_LOG === "1") return;
  throw new AppError(503, "mail_not_configured", "O envio de e-mail não está configurado neste servidor.");
}

/**
 * Entrega por SMTP quando BRIO_SMTP_URL existe (remetente em BRIO_MAIL_FROM).
 * Sem SMTP, grava em data/outbox.log (BRIO_OUTBOX muda o caminho) e em `outbox`, na memória, para os testes.
 */
export async function sendMail(m: Mail): Promise<void> {
  outbox.push(m);
  if (outbox.length > 50) outbox.shift();
  if (process.env.NODE_ENV === "test") return;
  if (smtpConfigured()) {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport(process.env.BRIO_SMTP_URL as string);
    try {
      await transport.sendMail({ from: process.env.BRIO_MAIL_FROM ?? "Edrin <no-reply@localhost>", to: m.to, subject: m.subject, text: m.text });
    } catch (e) {
      console.error("falha no envio de e-mail", e);
      throw new AppError(502, "mail_failed", "Não foi possível enviar o e-mail agora.");
    }
    return;
  }
  const file = process.env.BRIO_OUTBOX ?? resolve(process.cwd(), "data/outbox.log");
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `--- ${new Date().toISOString()} to=${m.to} subject=${m.subject}\n${m.text}\n`);
}

import { buildValidDigitableLine } from "./boleto";
import { AppError } from "./service/errors";

export type ChargeStatus = "aberto" | "pago" | "vencido" | "cancelado";

export type CreateBoletoInput = {
  externalReference: string;
  amountCents: number;
  dueDate: string; // YYYY-MM-DD
  description: string;
  customer: { name: string; email: string; document: string };
};

export type ProviderBoletoResult = {
  provider: string;
  externalId: string;
  status: ChargeStatus;
  digitableLine: string;
  boletoUrl: string;
  dueDate: string;
};

export type ProviderStatusResult = {
  status: ChargeStatus;
  paidAt: string | null;
  digitableLine?: string;
  boletoUrl?: string;
};

export interface BoletoProvider {
  readonly name: string;
  createBoleto(input: CreateBoletoInput): Promise<ProviderBoletoResult>;
  checkBoleto(externalId: string): Promise<ProviderStatusResult>;
  cancelBoleto?(externalId: string): Promise<void>;
}

/** Mapeia o status de cobrança do Asaas para o status do Edrin. */
export function mapAsaasStatus(status: string): ChargeStatus {
  switch (status.toUpperCase()) {
    case "RECEIVED":
    case "CONFIRMED":
    case "RECEIVED_IN_CASH":
      return "pago";
    case "OVERDUE":
      return "vencido";
    case "REFUNDED":
    case "DELETED":
    case "REFUND_REQUESTED":
      return "cancelado";
    default:
      return "aberto";
  }
}

/**
 * Driver Asaas (API v3). Usa sandbox por padrão (BRIO_ASAAS_ENV=sandbox) e chave em BRIO_ASAAS_API_KEY.
 * Fontes oficiais registradas em docs/referencias.md.
 */
export class AsaasBoletoProvider implements BoletoProvider {
  readonly name = "asaas";
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(opts: { apiKey: string; env?: "sandbox" | "production" }) {
    this.apiKey = opts.apiKey;
    this.baseUrl = opts.env === "production" ? "https://api.asaas.com/api/v3" : "https://sandbox.asaas.com/api/v3";
  }

  private async req<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        "access_token": this.apiKey,
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new AppError(502, "provider_failed", `Falha ao comunicar com o provedor de boleto (${res.status}). ${txt.slice(0, 120)}`.trim());
    }
    return (await res.json()) as T;
  }

  private async ensureCustomer(c: CreateBoletoInput["customer"]): Promise<string> {
    const cpfCnpj = c.document.replace(/\D/g, "");
    if (cpfCnpj) {
      const found = await this.req<{ data?: { id: string }[] }>(`/customers?cpfCnpj=${encodeURIComponent(cpfCnpj)}`);
      if (found.data?.[0]?.id) return found.data[0].id;
    }
    const created = await this.req<{ id: string }>("/customers", {
      method: "POST",
      body: JSON.stringify({ name: c.name, email: c.email, cpfCnpj: cpfCnpj || undefined }),
    });
    return created.id;
  }

  async createBoleto(input: CreateBoletoInput): Promise<ProviderBoletoResult> {
    const customerId = await this.ensureCustomer(input.customer);
    const payment = await this.req<{ id: string; status: string; bankSlipUrl?: string; dueDate?: string }>("/payments", {
      method: "POST",
      body: JSON.stringify({
        customer: customerId,
        billingType: "BOLETO",
        value: Number((input.amountCents / 100).toFixed(2)),
        dueDate: input.dueDate,
        description: input.description.slice(0, 250),
        externalReference: input.externalReference,
      }),
    });

    let digitableLine = "";
    try {
      const idf = await this.req<{ identificationField?: string }>(`/payments/${encodeURIComponent(payment.id)}/identificationField`);
      digitableLine = idf.identificationField ?? "";
    } catch {
      // Alguns boletos em sandbox levam instantes para expor a linha digitável
    }

    return {
      provider: this.name,
      externalId: payment.id,
      status: mapAsaasStatus(payment.status ?? "PENDING"),
      digitableLine,
      boletoUrl: payment.bankSlipUrl ?? "",
      dueDate: payment.dueDate ?? input.dueDate,
    };
  }

  async checkBoleto(externalId: string): Promise<ProviderStatusResult> {
    const p = await this.req<{ status: string; paymentDate?: string; confirmedDate?: string; bankSlipUrl?: string }>(
      `/payments/${encodeURIComponent(externalId)}`,
    );
    const status = mapAsaasStatus(p.status ?? "PENDING");
    const paidAt = status === "pago" ? (p.paymentDate ?? p.confirmedDate ?? new Date().toISOString().slice(0, 10)) : null;
    return { status, paidAt, boletoUrl: p.bankSlipUrl };
  }
}

/** Driver em memória para testes unitários, integração e e2e (nunca chama rede real). */
export class FakeBoletoProvider implements BoletoProvider {
  readonly name = "fake";
  private seq = 0;
  private store = new Map<string, { status: ChargeStatus; paidAt: string | null; digitableLine: string; boletoUrl: string }>();

  async createBoleto(input: CreateBoletoInput): Promise<ProviderBoletoResult> {
    this.seq += 1;
    const externalId = `fake_pay_${this.seq}`;
    const digitableLine = buildValidDigitableLine({
      bankCode: "461",
      dueDate: input.dueDate,
      amountCents: input.amountCents,
      seed: String(this.seq).padStart(25, "0"),
    });
    const boletoUrl = `https://sandbox.edrin.test/boleto/${externalId}`;
    this.store.set(externalId, { status: "aberto", paidAt: null, digitableLine, boletoUrl });
    return { provider: this.name, externalId, status: "aberto", digitableLine, boletoUrl, dueDate: input.dueDate };
  }

  async checkBoleto(externalId: string): Promise<ProviderStatusResult> {
    const cur = this.store.get(externalId);
    if (!cur) throw new AppError(404, "provider_not_found", "Cobrança não encontrada no provedor.");
    return { status: cur.status, paidAt: cur.paidAt, digitableLine: cur.digitableLine, boletoUrl: cur.boletoUrl };
  }

  setStatus(externalId: string, status: ChargeStatus, paidAt: string | null = null): void {
    const cur = this.store.get(externalId);
    if (cur) this.store.set(externalId, { ...cur, status, paidAt });
  }

  reset(): void {
    this.seq = 0;
    this.store.clear();
  }
}

let testProvider: BoletoProvider | null = null;

export function setBoletoProviderForTest(p: BoletoProvider | null): void {
  testProvider = p;
}

export function providerConfigured(): boolean {
  return Boolean(testProvider || process.env.BRIO_ASAAS_API_KEY?.trim());
}

export function getBoletoProvider(): BoletoProvider | null {
  if (testProvider) return testProvider;
  const key = process.env.BRIO_ASAAS_API_KEY?.trim();
  if (!key) return null;
  const env = process.env.BRIO_ASAAS_ENV === "production" ? "production" : "sandbox";
  return new AsaasBoletoProvider({ apiKey: key, env });
}

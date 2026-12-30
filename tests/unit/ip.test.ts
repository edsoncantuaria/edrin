import { describe, expect, it } from "vitest";
import { pickIp } from "@/lib/ip";

describe("pickIp", () => {
  it("prefere o cabeçalho da Cloudflare", () => {
    expect(pickIp("203.0.113.7", "198.51.100.1, 192.0.2.9")).toBe("203.0.113.7");
  });
  it("usa o último item válido de x-forwarded-for, não o que o cliente escreveu", () => {
    expect(pickIp(null, "1.1.1.1, 198.51.100.1")).toBe("198.51.100.1");
    expect(pickIp(null, "2001:db8::1, lixo, ")).toBe("2001:db8::1");
  });
  it("ignora valores inválidos", () => {
    expect(pickIp("não é ip", "também não")).toBe("local");
    expect(pickIp(null, null)).toBe("local");
  });
});

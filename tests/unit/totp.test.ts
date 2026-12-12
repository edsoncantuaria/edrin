import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, hotp, newTotpSecret, openSecret, otpauthUri, sealSecret, totpAt, verifyTotp } from "@/lib/totp";

// Vetores do RFC 6238 (apêndice B), segredo ASCII "12345678901234567890", SHA-1. Os de 8 dígitos terminam nos mesmos 6 dígitos.
const RFC = base32Encode(Buffer.from("12345678901234567890"));

describe("TOTP (RFC 6238)", () => {
  it("bate com os vetores oficiais", () => {
    expect(totpAt(RFC, 59_000)).toBe("287082");
    expect(totpAt(RFC, 1_111_111_109_000)).toBe("081804");
    expect(totpAt(RFC, 1_111_111_111_000)).toBe("050471");
    expect(totpAt(RFC, 1_234_567_890_000)).toBe("005924");
    expect(totpAt(RFC, 2_000_000_000_000)).toBe("279037");
  });
  it("HOTP do RFC 4226", () => {
    const k = Buffer.from("12345678901234567890");
    expect(["755224", "287082", "359152", "969429", "338314"]).toEqual([0, 1, 2, 3, 4].map((c) => hotp(k, c)));
  });
  it("base32 faz ida e volta e recusa lixo", () => {
    const b = Buffer.from([0, 1, 2, 250, 251, 252, 253, 254, 255]);
    expect(base32Decode(base32Encode(b))).toEqual(b);
    expect(() => base32Decode("1!?")).toThrow();
    expect(newTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });
  it("aceita 1 passo de folga, recusa mais que isso e recusa reuso", () => {
    const t = 1_700_000_000_000;
    const code = totpAt(RFC, t);
    expect(verifyTotp(RFC, code, t)).not.toBeNull();
    expect(verifyTotp(RFC, code, t + 30_000)).not.toBeNull();
    expect(verifyTotp(RFC, code, t + 90_000)).toBeNull();
    const step = verifyTotp(RFC, code, t)!;
    expect(verifyTotp(RFC, code, t, step)).toBeNull();
  });
  it("só aceita 6 dígitos", () => {
    expect(verifyTotp(RFC, "12345", 0)).toBeNull();
    expect(verifyTotp(RFC, "abcdef", 0)).toBeNull();
    expect(verifyTotp(RFC, "1234567", 0)).toBeNull();
  });
  it("monta o link otpauth que os aplicativos leem", () => {
    const u = otpauthUri("a@b.test", "Edrin", "ABCDEF");
    expect(u).toBe("otpauth://totp/Edrin%3Aa%40b.test?secret=ABCDEF&issuer=Edrin&algorithm=SHA1&digits=6&period=30");
  });
  it("cifra o segredo em repouso e falha com a chave errada ou dado adulterado", () => {
    const s = newTotpSecret();
    const sealed = sealSecret(s, "chave-mestra-de-teste-123");
    expect(sealed).not.toContain(s);
    expect(openSecret(sealed, "chave-mestra-de-teste-123")).toBe(s);
    expect(() => openSecret(sealed, "outra-chave-qualquer-123")).toThrow();
    const [iv, tag, enc] = sealed.split(".");
    const flipped = Buffer.from(enc, "base64"); flipped[0] ^= 1;
    expect(() => openSecret([iv, tag, flipped.toString("base64")].join("."), "chave-mestra-de-teste-123")).toThrow();
  });
});

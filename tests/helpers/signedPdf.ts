import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** PDF mínimo (uma página, texto em Helvetica) e a versão assinada com PAdES (CMS destacado, openssl). Só para testes. */
function basePdf(text: string): Buffer {
  const stream = `BT /F1 9 Tf 20 700 Td (${text}) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.7\n";
  const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

export function unsignedPdf(text: string): Buffer { return basePdf(text); }

export type SignOpts = { name?: string; tamperAfter?: boolean; text?: string };

export function signedPdf(text: string, opts: SignOpts = {}): Buffer {
  const dir = mkdtempSync(join(tmpdir(), "edrin-sig-"));
  try {
    const key = join(dir, "k.pem"), crt = join(dir, "c.pem");
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", crt, "-days", "30", "-subj", `/CN=${opts.name ?? "FULANA DE TESTE:12345678909"}/O=AC Teste`], { stdio: "ignore" });
    const orig = basePdf(text);
    const prev = Number(/startxref\n(\d+)/.exec(orig.toString("latin1"))![1]);
    const SIZE = 8192;
    const objNo = 6;
    const head = `${objNo} 0 obj\n<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached /M (D:20261203120000Z) /Name (Teste) /ByteRange [0 0000000000 0000000000 0000000000] /Contents <`;
    const mid = orig.toString("latin1") + "\n" + head;
    const tailObj = `> >>\nendobj\n`;
    const objOff = orig.length + 1;
    const xrefOff = mid.length + SIZE * 2 + tailObj.length;
    const tail = `${tailObj}xref\n${objNo} 1\n${String(objOff).padStart(10, "0")} 00000 n \ntrailer\n<< /Size ${objNo + 1} /Root 1 0 R /Prev ${prev} >>\nstartxref\n${xrefOff}\n%%EOF\n`;
    const gapStart = mid.length - 0; // posição do '<' é mid.length - 1
    const b1 = gapStart - 1, b2 = gapStart + SIZE * 2 + 1, b3 = mid.length + SIZE * 2 + tail.length - b2;
    const br = `[0 ${String(b1).padStart(10, "0")} ${String(b2).padStart(10, "0")} ${String(b3).padStart(10, "0")}]`;
    const midFixed = mid.replace("[0 0000000000 0000000000 0000000000]", br);
    const full = Buffer.from(midFixed + "0".repeat(SIZE * 2) + tail, "latin1");
    const content = Buffer.concat([full.subarray(0, b1), full.subarray(b2)]);
    const cpath = join(dir, "content.bin"), spath = join(dir, "sig.der");
    writeFileSync(cpath, content);
    execFileSync("openssl", ["cms", "-sign", "-binary", "-in", cpath, "-signer", crt, "-inkey", key, "-outform", "DER", "-out", spath, "-md", "sha256", "-nosmimecap"], { stdio: "ignore" });
    const hex = readFileSync(spath).toString("hex").padEnd(SIZE * 2, "0");
    if (hex.length > SIZE * 2) throw new Error("assinatura maior que o espaço reservado");
    const signed = Buffer.from(midFixed + hex + tail, "latin1");
    if (opts.tamperAfter) { const i = signed.indexOf("(Teste)"); signed[i + 1] = 0x58; } // muda 1 byte coberto pela assinatura
    return signed;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

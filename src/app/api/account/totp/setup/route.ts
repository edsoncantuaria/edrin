import QRCode from "qrcode";
import { getDb } from "@/lib/db";
import { json, route } from "@/lib/http";
import { startTotpSetup } from "@/lib/service/totp";
import { limits } from "@/lib/ratelimit";

export const POST = route(async (_req, { session }) => {
  const r = startTotpSetup(getDb(), session!.userId, "Edrin");
  const svg = await QRCode.toString(r.uri, { type: "svg", margin: 1, width: 192, errorCorrectionLevel: "M" });
  return json({ secret: r.secret, uri: r.uri, qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}` });
}, { auth: true, limit: { key: "totp", max: limits.login, windowMs: 60_000 } });

import { createHmac, timingSafeEqual } from "node:crypto";

const SESSION_HOURS = 12;

function secret() {
  return process.env.ADMIN_PASSWORD ?? "";
}

export function createToken(username: string): string {
  const payload = JSON.stringify({ u: username, exp: Date.now() + SESSION_HOURS * 3600_000 });
  const body = Buffer.from(payload).toString("base64url");
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token: string | undefined): boolean {
  if (!token) return false;
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;

  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    return typeof payload.exp === "number" && payload.exp > Date.now();
  } catch {
    return false;
  }
}

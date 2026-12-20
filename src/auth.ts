import { createHmac, timingSafeEqual } from "node:crypto";

/** Owner auth: password from env, signed expiring session cookie.
 *  If OWNER_PASSWORD is unset the server runs in demo mode (no auth) and warns. */
export function authEnabled(): boolean {
  return Boolean(process.env.OWNER_PASSWORD);
}

function secret(): string {
  return process.env.SESSION_SECRET || process.env.OWNER_PASSWORD || "demo-secret";
}

export function checkPassword(candidate: string): boolean {
  const expected = process.env.OWNER_PASSWORD || "";
  if (!expected) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createSessionToken(now = Date.now()): string {
  const expires = now + 7 * 24 * 60 * 60 * 1000;
  const payload = `owner.${expires}`;
  const sig = createHmac("sha256", secret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "owner") return false;
  const expires = Number(parts[1]);
  if (!Number.isFinite(expires) || expires < now) return false;
  const expected = createHmac("sha256", secret()).update(`owner.${parts[1]}`).digest("hex");
  const a = Buffer.from(parts[2]);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function sessionFromCookie(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === "clinic_session") return rest.join("=");
  }
  return undefined;
}

export function isAuthorised(cookieHeader: string | undefined, authHeader: string | undefined): boolean {
  if (!authEnabled()) return true; // demo mode
  if (verifySessionToken(sessionFromCookie(cookieHeader))) return true;
  if (authHeader?.startsWith("Bearer ")) return checkPassword(authHeader.slice(7));
  return false;
}

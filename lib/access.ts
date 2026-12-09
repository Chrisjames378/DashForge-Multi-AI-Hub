import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_TTL_SECONDS = 12 * 60 * 60;
const COOKIE_NAME = "dashforge_access";

function secret() { return process.env.DASHFORGE_ACCESS_SECRET || ""; }
function password() { return process.env.DASHFORGE_ACCESS_PASSWORD || ""; }

export function isAccessConfigured() {
  return password().length >= 12 && secret().length >= 32;
}

function signature(expiry: string) {
  return createHmac("sha256", secret()).update(expiry).digest("hex");
}

export function createAccessToken() {
  const expiry = String(Math.floor(Date.now() / 1000) + COOKIE_TTL_SECONDS);
  return `${expiry}.${signature(expiry)}`;
}

export function verifyAccessToken(token?: string) {
  if (!isAccessConfigured() || !token) return false;
  const [expiry, supplied] = token.split(".");
  if (!expiry || !supplied || !/^\d+$/.test(expiry)) return false;
  if (Number(expiry) <= Math.floor(Date.now() / 1000)) return false;
  const expected = Buffer.from(signature(expiry), "hex");
  let actual: Buffer;
  try { actual = Buffer.from(supplied, "hex"); } catch { return false; }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function verifyAccessPassword(candidate: string) {
  if (!isAccessConfigured()) return false;
  const key = secret();
  const expected = createHmac("sha256", key).update(password()).digest();
  const actual = createHmac("sha256", key).update(candidate).digest();
  return timingSafeEqual(actual, expected);
}

export const accessCookieName = COOKIE_NAME;
export const accessCookieMaxAge = COOKIE_TTL_SECONDS;

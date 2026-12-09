import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const cookie = "contabilita_session";
const lifetime = 8 * 60 * 60;
const verifierPattern = /^scrypt:([a-f0-9]{32}):([a-f0-9]{64})$/;

export function accessConfigured() {
  const key = process.env.APP_ACCESS_KEY ?? "";
  const usableKey = key.startsWith("scrypt:") ? verifierPattern.test(key) : key.length >= 24;
  return usableKey
    && (process.env.APP_SESSION_SECRET?.length ?? 0) >= 32;
}

function equal(a: string, b: string) {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function validAccessKey(candidate: string, configured: string) {
  const verifier = verifierPattern.exec(configured);
  if (!verifier) return equal(candidate, configured);
  const [, salt, hash] = verifier;
  return timingSafeEqual(scryptSync(candidate, Buffer.from(salt, "hex"), 32), Buffer.from(hash, "hex"));
}

function sign(value: string) {
  return createHmac("sha256", process.env.APP_SESSION_SECRET!).update(value)
    .update(process.env.APP_ACCESS_KEY!).digest("base64url");
}

export function sameOrigin(request: NextRequest) {
  // Sec-Fetch-Site prevents cross-site browser requests, including sibling domains.
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  return origin === request.nextUrl.origin || (site === "same-origin" && origin !== "null");
}

export function authenticatedSession(request: NextRequest) {
  const token = request.cookies.get(cookie)?.value;
  if (!accessConfigured() || !token || !/^\d{10}\.[\w-]{24}\.[\w-]{43}$/.test(token)) return null;
  const [expires, nonce, signature] = token.split(".");
  return Number(expires) > Date.now() / 1000 && equal(signature, sign(expires + "." + nonce)) ? token : null;
}

export function authenticated(request: NextRequest) {
  return authenticatedSession(request) !== null;
}

export function privateJson(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function setSession(request: NextRequest, key: string | null) {
  if (key !== null && !accessConfigured()) return privateJson({ error: "Accesso personale da configurare." }, 503);
  if (key !== null && !validAccessKey(key, process.env.APP_ACCESS_KEY!)) return privateJson({ error: "Codice di accesso non valido." }, 401);
  const payload = (Math.floor(Date.now() / 1000) + lifetime) + "." + randomBytes(18).toString("base64url");
  const response = privateJson({ signedIn: key !== null });
  response.cookies.set(cookie, key === null ? "" : payload + "." + sign(payload), {
    path: "/", httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:" || process.env.VERCEL === "1",
    maxAge: key === null ? 0 : lifetime,
  });
  if (key === null) response.cookies.set("contabilita_gemini", "", { path: "/api/ai", maxAge: 0 });
  return response;
}

const buckets = new Map<string, { count: number; reset: number }>();

export function rateAllowed(scope: string, max: number, windowMs: number, weight = 1) {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.reset <= now) buckets.delete(key);
  const bucket = buckets.get(scope) ?? { count: 0, reset: now + windowMs };
  if (bucket.count + weight > max || (!buckets.has(scope) && buckets.size >= 1000)) return false;
  bucket.count += weight;
  buckets.set(scope, bucket);
  return true;
}

export async function readJson(request: NextRequest, limit: number): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader || !request.headers.get("content-type")?.startsWith("application/json")) return undefined;
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return undefined;
      }
      chunks.push(Buffer.from(value));
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  } finally {
    reader.releaseLock();
  }
}

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

const cookie = "contabilita_gemini";
export const personalKeyPattern = /^[A-Za-z0-9._-]{20,200}$/;

export function personalGeminiAvailable(request: NextRequest) {
  return process.env.VERCEL !== "1" && process.env.APP_PERSONAL_MODE === "1"
    && ["localhost", "127.0.0.1", "[::1]"].includes(request.nextUrl.hostname);
}

function sealKey() {
  return createHmac("sha256", process.env.APP_SESSION_SECRET!).update("contabilita:gemini:v1").digest();
}

export function getPersonalGemini(request: NextRequest, session: string) {
  const sealed = request.cookies.get(cookie)?.value;
  if (!personalGeminiAvailable(request) || !sealed || !/^[\w-]{64,320}$/.test(sealed)) return undefined;
  try {
    const bytes = Buffer.from(sealed, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", sealKey(), bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(session));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const value = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
    return personalKeyPattern.test(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function setPersonalGemini(request: NextRequest, response: NextResponse, session: string, value?: string) {
  let sealed = "";
  if (value) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", sealKey(), iv);
    cipher.setAAD(Buffer.from(session));
    const encoded = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
    sealed = Buffer.concat([iv, cipher.getAuthTag(), encoded]).toString("base64url");
  }
  response.cookies.set(cookie, sealed, {
    path: "/api/ai", httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:",
    maxAge: value ? Math.max(0, Number(session.split(".")[0]) - Math.floor(Date.now() / 1000)) : 0,
  });
  return response;
}

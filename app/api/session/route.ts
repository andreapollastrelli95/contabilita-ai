import { NextRequest } from "next/server";
import { accessConfigured, authenticated, privateJson, rateAllowed, readJson, sameOrigin, setSession } from "@/lib/access";
import { z } from "zod";

export function GET(request: NextRequest) {
  return privateJson({ signedIn: authenticated(request), configured: accessConfigured() });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return privateJson({ error: "Origine non autorizzata." }, 403);
  const input = z.object({ key: z.string().min(1).max(256) }).safeParse(await readJson(request, 1024));
  if (!input.success) return privateJson({ error: "Inserisci il codice di accesso." }, 400);
  const ip = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for") ?? "unknown" : "local";
  if (!rateAllowed("login:" + ip, 8, 60_000)) return privateJson({ error: "Attendi un minuto prima di riprovare." }, 429);
  return setSession(request, input.data.key);
}

export function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return privateJson({ error: "Origine non autorizzata." }, 403);
  return setSession(request, null);
}

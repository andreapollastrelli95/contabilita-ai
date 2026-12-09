import { NextRequest } from "next/server";
import { ai, ProviderError } from "@/lib/ai";
import { authenticated, privateJson, rateAllowed, readJson, sameOrigin } from "@/lib/access";
import { requestSchema, type MediaType } from "@/lib/contracts";

export const maxDuration = 30;

function signatureValid(type: MediaType, data: string) {
  const first = Buffer.from(data.slice(0, 16), "base64");
  if (type === "application/pdf") return first.subarray(0, 5).toString("ascii") === "%PDF-";
  return first.toString("hex").startsWith(type === "image/png" ? "89504e470d0a1a0a" : "ffd8ff");
}

export function GET(request: NextRequest) {
  if (!authenticated(request)) return privateJson({ error: "Accedi allo spazio personale." }, 401);
  return privateJson(ai.status());
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return privateJson({ error: "Origine non autorizzata." }, 403);
  if (!authenticated(request)) return privateJson({ error: "Accedi allo spazio personale." }, 401);
  const body = await readJson(request, 2_250_000);
  const verify = typeof body === "object" && body !== null && "verify" in body && body.verify === true;
  if (!rateAllowed(verify ? "verify" : "ai", verify ? 4 : 12, 60_000)) {
    return privateJson({ error: "Troppe richieste. Attendi un minuto prima di riprovare." }, 429);
  }
  try {
    if (verify) {
      await ai.verify();
      return privateJson(ai.status());
    }
    const input = requestSchema.safeParse(body);
    if (!input.success || (input.data.media && !signatureValid(input.data.media.type, input.data.media.data))) {
      return privateJson({ error: "Richiesta o allegato non valido. Controlla formato, dimensioni e consenso." }, 400);
    }
    return privateJson(await ai.generate(input.data));
  } catch (error) {
    if (!(error instanceof ProviderError)) return privateJson({ error: "Errore temporaneo del servizio." }, 503);
    return privateJson({ error: error.message, ...ai.status() }, error.kind === "quota" ? 429 : error.kind === "invalid" ? 422 : 503);
  }
}

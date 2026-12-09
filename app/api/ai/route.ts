import { NextRequest } from "next/server";
import { ai, ProviderError } from "@/lib/ai";
import { authenticatedSession, privateJson, rateAllowed, readJson, sameOrigin } from "@/lib/access";
import { requestSchema, type MediaType } from "@/lib/contracts";
import { getPersonalGemini, personalGeminiAvailable, personalKeyPattern, setPersonalGemini } from "@/lib/personal-gemini";

export const maxDuration = 30;

function signatureValid(type: MediaType, data: string) {
  const first = Buffer.from(data.slice(0, 16), "base64");
  if (type === "application/pdf") return first.subarray(0, 5).toString("ascii") === "%PDF-";
  return first.toString("hex").startsWith(type === "image/png" ? "89504e470d0a1a0a" : "ffd8ff");
}

export function GET(request: NextRequest) {
  const session = authenticatedSession(request);
  if (!session) return privateJson({ error: "Accedi allo spazio personale." }, 401);
  return privateJson(status(request, getPersonalGemini(request, session)));
}

function status(request: NextRequest, personal?: string) {
  return { ...ai.status(personal), personalAvailable: personalGeminiAvailable(request) };
}

async function changePersonalGemini(request: NextRequest) {
  if (!sameOrigin(request)) return privateJson({ error: "Origine non autorizzata." }, 403);
  const session = authenticatedSession(request);
  if (!session) return privateJson({ error: "Accedi allo spazio personale." }, 401);
  if (!personalGeminiAvailable(request)) return privateJson({ error: "La chiave personale è disponibile nell’app locale." }, 403);
  if (request.method === "DELETE") return setPersonalGemini(request, privateJson(status(request)), session);
  if (!rateAllowed("personal-gemini", 12, 60_000)) return privateJson({ error: "Attendi un minuto prima di riprovare." }, 429);
  const input = await readJson(request, 512);
  const key = input && typeof input === "object" && "key" in input && typeof input.key === "string" ? input.key.trim() : "";
  if (!personalKeyPattern.test(key)) return privateJson({ error: "Incolla una chiave API Gemini valida nel formato originale." }, 400);
  return setPersonalGemini(request, privateJson(status(request, key)), session, key);
}

export const PUT = changePersonalGemini;
export const DELETE = changePersonalGemini;

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return privateJson({ error: "Origine non autorizzata." }, 403);
  const session = authenticatedSession(request);
  if (!session) return privateJson({ error: "Accedi allo spazio personale." }, 401);
  const personal = getPersonalGemini(request, session);
  const body = await readJson(request, 2_250_000);
  const verify = typeof body === "object" && body !== null && "verify" in body && body.verify === true;
  if (!rateAllowed(verify ? "verify" : "ai", verify ? 4 : 12, 60_000)) {
    return privateJson({ error: "Troppe richieste. Attendi un minuto prima di riprovare." }, 429);
  }
  try {
    if (verify) {
      await ai.verify(personal);
      return privateJson(status(request, personal));
    }
    const input = requestSchema.safeParse(body);
    if (!input.success || (input.data.media && !signatureValid(input.data.media.type, input.data.media.data))) {
      return privateJson({ error: "Richiesta o allegato non valido. Controlla formato, dimensioni e consenso." }, 400);
    }
    return privateJson(await ai.generate(input.data, personal));
  } catch (error) {
    if (!(error instanceof ProviderError)) return privateJson({ error: "Errore temporaneo del servizio." }, 503);
    return privateJson({ error: error.message, ...status(request, personal) }, error.kind === "quota" ? 429 : error.kind === "invalid" ? 422 : 503);
  }
}

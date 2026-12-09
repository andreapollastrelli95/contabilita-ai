import { NextRequest } from "next/server";
import { ai, ProviderError } from "@/lib/ai";
import { authenticatedSession, privateJson, rateAllowed, readJson, sameOrigin } from "@/lib/access";
import { documentLimits, requestSchema } from "@/lib/contracts";
import { anonymize, mediaSignature } from "@/lib/document-safety";
import { runConsultation } from "@/lib/consultations";
import { getPersonalGemini, personalGeminiAvailable, personalKeyPattern, setPersonalGemini } from "@/lib/personal-gemini";

export const maxDuration = 60;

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
  const body = await readJson(request, documentLimits.requestBytes);
  const verify = typeof body === "object" && body !== null && "verify" in body && body.verify === true;
  if (!rateAllowed(verify ? "verify" : "ai", verify ? 4 : 12, 60_000)) {
    return privateJson({ error: "Troppe richieste. Attendi un minuto prima di riprovare." }, 429);
  }
  try {
    if (verify) {
      await ai.verify(personal);
      return privateJson(status(request, personal));
    }
    if (typeof body === "object" && body !== null && ("excerpt" in body || "media" in body)) {
      return privateJson({ error: "Aggiorna l’app per inviare allegati con il nuovo controllo di riservatezza." }, 400);
    }
    const input = requestSchema.safeParse(body);
    if (!input.success) {
      return privateJson({ error: "Richiesta o allegato non valido. Controlla formato, dimensioni e consenso." }, 400);
    }
    for (const document of input.data.documents ?? []) {
      if (document.kind === "text" && document.text !== anonymize(document.text)) {
        return privateJson({ error: "Maschera gli identificativi riconoscibili negli estratti prima dell’invio." }, 400);
      }
      if (document.kind === "media" && !mediaSignature(document.type, Buffer.from(document.data.slice(0, 16), "base64"))) {
        return privateJson({ error: "Il contenuto di un allegato non corrisponde al formato selezionato." }, 400);
      }
    }
    const consultation = input.data.consultation;
    const requests = consultation?.type === "Approfondita" || consultation?.type === "Contraddittorio" ? consultation.roles.length + 1 : 1;
    if (!rateAllowed("gemini-generation", 10, 60_000, requests)) {
      return privateJson({ error: "Raggiunto il limite di richieste per questo minuto. Attendi prima di riprovare." }, 429);
    }
    return privateJson(await runConsultation(input.data, personal, request.signal));
  } catch (error) {
    if (request.signal.aborted) return privateJson({ error: "Richiesta annullata." }, 499);
    if (!(error instanceof ProviderError)) return privateJson({ error: "Errore temporaneo del servizio." }, 503);
    return privateJson({ error: error.message, ...status(request, personal) }, error.kind === "quota" ? 429 : error.kind === "invalid" ? 422 : 503);
  }
}

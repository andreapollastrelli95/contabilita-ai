import assert from "node:assert/strict";
import { test } from "node:test";
import { consultationSchema, requestSchema, type AIRequest } from "../lib/contracts";
import { consultationPlan, runConsultation } from "../lib/consultations";
import { mediaSignature, anonymize } from "../lib/document-safety";
import type { AIProvider } from "../lib/ai";
import { interlocutors, specialists, suggestSpecialists } from "../lib/stakeholders";

function scenario(type: "Rapida" | "Contraddittorio", selective: boolean): AIRequest {
  return requestSchema.parse({
    prompt: "Caso sintetico di acquisto", mode: "Relazione professionale", context: null, consent: true,
    documentPrivacy: "synthetic-or-anonymized",
    documents: [{ id: "D1", kind: "text", text: "Preventivo sintetico" }, { id: "D2", kind: "text", text: "Esempio contabile" }],
    consultation: { type, roles: [{ id: "commercialista", shared: ["D1"] }, { id: "contabile", shared: [selective ? "D2" : "D1"] }] },
  });
}

test("registro distinto, selezione pertinente e limiti del tavolo", () => {
  assert.equal(specialists.length, 24);
  assert.equal(interlocutors.length, 12);
  assert.equal(new Set([...specialists, ...interlocutors].map((item) => item.id)).size, 36);
  assert.equal(suggestSpecialists("assunzione di un dipendente").ids[0], "lavoro");
  assert.equal(suggestSpecialists("Appalto pubblico").ids[0], "rup");
  assert.equal(consultationSchema.safeParse({ type: "Approfondita", roles: [{ id: "cfo" }] }).success, false);
  assert.throws(() => consultationPlan(scenario("Rapida", true)), /documenti diversi/);
});

test("l’orchestratore invia soltanto i documenti assegnati e sintetizza senza originali", async () => {
  const calls: { ids: string[]; guide?: string }[] = [];
  const provider = {
    generate: async (request, _key, _signal, guide) => {
      calls.push({ ids: request.documents?.map((item) => item.id) ?? [], guide });
      return { text: "Prospettiva di prova", sources: [] };
    },
  } satisfies Pick<AIProvider, "generate">;
  const adapter = { ...provider, verify: async () => undefined, status: () => { throw new Error("Non richiesto"); } };
  const signal = new AbortController().signal;
  await runConsultation(scenario("Rapida", false), undefined, signal, adapter);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls.splice(0)[0].ids, ["D1"]);
  const report = await runConsultation(scenario("Contraddittorio", true), undefined, signal, adapter);
  assert.deepEqual(calls.map((item) => item.ids), [["D1"], ["D2"], []]);
  assert.match(calls[2].guide!, /divergenze/);
  assert.equal("perspectives" in report && report.perspectives?.length, 2);
});

test("valida i documenti, esige conferma e riconosce le firme dei media", () => {
  const input = scenario("Rapida", false);
  assert.equal(requestSchema.safeParse({ ...input, documentPrivacy: undefined }).success, false);
  assert.equal(requestSchema.safeParse({ ...input, documents: [input.documents![0], input.documents![0]] }).success, false);
  assert.equal(mediaSignature("application/pdf", Buffer.from("%PDF-1.4")), true);
  assert.equal(mediaSignature("image/jpeg", Buffer.from([255, 216, 255, 0])), true);
  assert.equal(mediaSignature("image/webp", Buffer.from("RIFF\x00\x00\x00\x00WEBP")), true);
  assert.equal(mediaSignature("image/png", Buffer.from("finto PDF")), false);
  assert.equal(anonymize("Ufficio: esempio@example.invalid"), "Ufficio: [EMAIL]");
});

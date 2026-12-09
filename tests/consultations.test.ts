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



test("estrae soltanto il contenuto incorporato da un CMS e rifiuta buste tronche", async () => {
  const { embeddedCmsContent } = await import("../lib/cms");
  const part = (tag: number, ...contents: Buffer[]) => {
    const data = Buffer.concat(contents);
    assert.ok(data.length < 128);
    return Buffer.concat([Buffer.from([tag, data.length]), data]);
  };
  const id = (last: number) => part(6, Buffer.from([42, 134, 72, 134, 247, 13, 1, 7, last]));
  const payload = Buffer.from("<Fattura>Test</Fattura>");
  const cms = part(48, id(2), part(160, part(48, part(2, Buffer.from([1])), part(49),
    part(48, id(1), part(160, part(4, payload))), part(49))));
  assert.equal(Buffer.from(embeddedCmsContent(cms)).toString(), payload.toString());
  assert.throws(() => embeddedCmsContent(cms.subarray(0, -2)));
});

test("interpreta grafici dichiarativi e lascia visibili i blocchi non ammessi", async () => {
  const { plotData, splitVisuals } = await import("../lib/visuals");
  const block = (value: object) => ["```visual", JSON.stringify(value), "```"].join("\n");
  const chart = { type: "waterfall", title: "Scenario", basis: "Simulazione", points: [{ label: "Entrate", value: 10 }, { label: "Uscite", value: -7 }] };
  const result = splitVisuals("Prima\n\n" + block(chart) + "\n\nDopo");
  assert.equal(result.visuals.length, 1);
  assert.match(result.text, /Prima[\s\S]+Dopo/);
  assert.deepEqual(plotData(chart.points).map((point) => point.range), [[0, 10], [3, 10]]);
  assert.equal(splitVisuals(block({ ...chart, type: "pie" })).visuals.length, 0);
});

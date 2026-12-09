import assert from "node:assert/strict";
import { test } from "node:test";
import type { AIRequest } from "../lib/contracts";

test("una chiave, fallimento esplicito, retry e blocco quota", async (t) => {
  const names = ["GEMINI_API_KEY_PRIMARY", "GEMINI_API_KEY_BACKUP_1", "GEMINI_API_KEY_BACKUP_2"] as const;
  const previous = names.map((name) => process.env[name]);
  for (const name of names) delete process.env[name];
  process.env[names[0]] = "synthetic-primary";
  const { ai } = await import("../lib/ai");
  const input: AIRequest = { prompt: "Caso sintetico", context: null, mode: "Automatica", consent: true, history: [], area: "Contabilità" };
  const keys: string[] = [];
  const replies: Response[] = [];
  const ok = () => Response.json({ candidates: [{ content: { parts: [{ text: "Risposta di prova" }] } }] });
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    keys.push(new Headers(init.headers).get("x-goog-api-key") ?? "");
    const response = replies.shift();
    assert.ok(response);
    return response;
  });
  try {
    replies.push(ok());
    assert.equal((await ai.generate(input)).text, "Risposta di prova");
    assert.deepEqual(keys.splice(0), ["synthetic-primary"]);
    process.env[names[1]] = "synthetic-backup";
    replies.push(Response.json({ error: { details: [{ reason: "API_KEY_INVALID" }] } }, { status: 400 }), ok());
    await ai.generate(input);
    assert.deepEqual(keys.splice(0), ["synthetic-primary", "synthetic-backup"]);
    replies.push(new Response(null, { status: 503 }), ok());
    await ai.generate(input);
    assert.deepEqual(keys.splice(0), ["synthetic-primary", "synthetic-primary"]);
    replies.push(Response.json({ error: { details: [{ reason: "API_KEY_INVALID" }] } }, { status: 400 }));
    await assert.rejects(() => ai.generate(input, "synthetic.personal"), { kind: "auth" });
    assert.deepEqual(keys.splice(0), ["synthetic.personal"]);
    replies.push(ok());
    await ai.generate(input, "synthetic.personal");
    assert.deepEqual(keys.splice(0), ["synthetic.personal"]);
    replies.push(new Response(null, { status: 429 }));
    await assert.rejects(() => ai.generate(input), { kind: "quota" });
    await assert.rejects(() => ai.generate(input), { kind: "quota" });
    assert.deepEqual(keys, ["synthetic-primary"]);
  } finally {
    names.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name];
      else process.env[name] = previous[index];
    });
  }
});

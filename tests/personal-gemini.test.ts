import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest, NextResponse } from "next/server";
import { getPersonalGemini, personalGeminiAvailable, setPersonalGemini } from "../lib/personal-gemini";

test("la chiave personale è cifrata, associata alla sessione e confinata al server locale", () => {
  const prior = [process.env.APP_SESSION_SECRET, process.env.APP_PERSONAL_MODE, process.env.VERCEL];
  process.env.APP_SESSION_SECRET = "synthetic-browser-test-signing-value";
  process.env.APP_PERSONAL_MODE = "1";
  delete process.env.VERCEL;
  try {
    const local = "http://127.0.0.1:3211/api/ai";
    const original = new NextRequest(local);
    const session = (Math.floor(Date.now() / 1000) + 3600) + ".synthetic-session-for-test";
    const personal = "synthetic.key-for-personal-test";
    const response = setPersonalGemini(original, NextResponse.json({ configured: true }), session, personal);
    const raw = response.headers.get("set-cookie")!;
    assert.ok(raw.includes("HttpOnly"));
    assert.ok(!raw.includes(personal));
    const request = new NextRequest(local, { headers: { cookie: raw.split(";")[0] } });
    assert.equal(getPersonalGemini(request, session), personal);
    assert.equal(getPersonalGemini(request, session + "-different"), undefined);
    assert.equal(personalGeminiAvailable(new NextRequest("https://example.test/api/ai")), false);
    process.env.VERCEL = "1";
    assert.equal(getPersonalGemini(request, session), undefined);
  } finally {
    ["APP_SESSION_SECRET", "APP_PERSONAL_MODE", "VERCEL"].forEach((name, i) => {
      if (prior[i] === undefined) delete process.env[name];
      else process.env[name] = prior[i];
    });
  }
});

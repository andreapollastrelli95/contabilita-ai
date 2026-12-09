import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { authenticated, setSession } from "../lib/access";

test("un codice breve con verificatore scrypt funziona e invalida le precedenti sessioni", () => {
  const priorKey = process.env.APP_ACCESS_KEY;
  const priorSecret = process.env.APP_SESSION_SECRET;
  const url = "https://example.test/api/session";
  const request = new NextRequest(url);
  const old = "synthetic-previous-long-access-key";
  const current = "test#codice";
  const salt = Buffer.alloc(16, 1);
  process.env.APP_SESSION_SECRET = "synthetic-signing-secret-for-session-test";
  const from = (cookie: string) => new NextRequest(url, { headers: { cookie: cookie.split(";")[0] } });
  try {
    process.env.APP_ACCESS_KEY = old;
    const previous = setSession(request, old);
    assert.equal(previous.status, 200);
    assert.equal(authenticated(from(previous.headers.get("set-cookie")!)), true);
    process.env.APP_ACCESS_KEY = "scrypt:" + salt.toString("hex") + ":" + scryptSync(current, salt, 32).toString("hex");
    assert.equal(authenticated(from(previous.headers.get("set-cookie")!)), false);
    assert.equal(setSession(request, old).status, 401);
    const response = setSession(request, current);
    assert.equal(response.status, 200);
    assert.equal(authenticated(from(response.headers.get("set-cookie")!)), true);
  } finally {
    if (priorKey === undefined) delete process.env.APP_ACCESS_KEY;
    else process.env.APP_ACCESS_KEY = priorKey;
    if (priorSecret === undefined) delete process.env.APP_SESSION_SECRET;
    else process.env.APP_SESSION_SECRET = priorSecret;
  }
});

import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  clearToken,
  getSessionTimeRemainingMs,
  getToken,
  SESSION_DURATION_MS,
  setToken,
} from "../src/lib/tab-session.ts";

function storage() {
  const entries = new Map();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
}

afterEach(() => {
  clearToken();
  delete globalThis.window;
});

test("a manual session stays in the same tab and legacy persistent values are removed", () => {
  const localStorage = storage();
  localStorage.setItem("bqa_token", "old-demo-token");
  localStorage.setItem("bqa_session_start", "old-demo-date");
  const sessionStorage = storage();
  globalThis.window = { localStorage, sessionStorage };
  setToken("fixture-only");
  assert.equal(getToken(), "fixture-only");
  assert.equal(localStorage.getItem("bqa_token"), null);
  assert.equal(localStorage.getItem("bqa_session_start"), null);
  assert.ok(getSessionTimeRemainingMs() <= SESSION_DURATION_MS);
  globalThis.window = { localStorage, sessionStorage: storage() };
  assert.equal(getToken(), null);
  globalThis.window = { localStorage, sessionStorage };
  assert.equal(getToken(), "fixture-only");
  clearToken();
  assert.equal(getToken(), null);
});

test("expiry and malformed session records fail closed", () => {
  const sessionStorage = storage();
  globalThis.window = { localStorage: storage(), sessionStorage };
  for (const value of [
    "{",
    JSON.stringify({ token: "fixture-only", expiresAt: Date.now() - 1 }),
    JSON.stringify({ token: "fixture-only", expiresAt: Date.now() + SESSION_DURATION_MS * 2 }),
    JSON.stringify({ token: "fixture-only", expiresAt: "never" }),
  ]) {
    sessionStorage.setItem("bqa_tab_session", value);
    assert.equal(getToken(), null);
    assert.equal(sessionStorage.getItem("bqa_tab_session"), null);
  }
});

test("storage restrictions keep a temporary memory session without breaking login", () => {
  globalThis.window = {
    get sessionStorage() { throw new Error("Storage unavailable"); },
    get localStorage() { throw new Error("Storage unavailable"); },
  };
  setToken("fixture-only");
  assert.equal(getToken(), "fixture-only");
  clearToken();
  assert.equal(getSessionTimeRemainingMs(), 0);
});

test("pending sign-out survives reload and suppresses any late bearer response", async () => {
  const sessionStorage = storage();
  globalThis.window = { localStorage: storage(), sessionStorage };
  const beforeReload = await import("../src/lib/tab-session.ts?logout-original");
  beforeReload.setToken("fixture-only");
  beforeReload.beginLogout();
  assert.equal(beforeReload.getToken(), null);
  const afterReload = await import("../src/lib/tab-session.ts?logout-retry");
  assert.equal(afterReload.isLogoutPending(), true);
  afterReload.setToken("late-fixture-only");
  assert.equal(afterReload.getToken(), null);
  afterReload.beginLogout();
  afterReload.allowSignInAfterReload();
  assert.equal(afterReload.isLogoutPending(), true);
  afterReload.setToken("late-fixture-only");
  const afterSuccess = await import("../src/lib/tab-session.ts?logout-success");
  assert.equal(afterSuccess.isLogoutPending(), false);
  assert.equal(afterSuccess.getToken(), null);
  afterSuccess.setToken("fresh-fixture-only");
  assert.equal(afterSuccess.getToken(), "fresh-fixture-only");
});

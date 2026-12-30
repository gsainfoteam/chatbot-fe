import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import axios from "axios";
import {
  getSessionExpiresAt, getSessionToken, saveSessionToken, syncSessionExpiry, watchWidgetSession,
} from "../src/api/widgetSession.ts";
// Inject only the transport, exercising the real widget Axios interceptors.
let adapter;
axios.defaults.adapter = (config) => adapter(config);
const { ensureSession, fetchWidgetHistory, sendWidgetChatMessage } = await import("../src/api/widgetChat.ts");
const { getGeneration, subscribeGeneration } = await import("../src/api/widgetGenerations.ts");

const start = Date.parse("2026-12-30T03:00:00Z");
const hour = 3600000;
const iso = (hours) => new Date(start + hours * hour).toISOString();
const expiry = (hours) => ({ "x-widget-session-expires-at": iso(hours) });
const page = "https://host.example/guide";
let issued;

beforeEach((t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: start });
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  } });
  globalThis.window = Object.assign(new EventTarget(), { location: { origin: "https://chat.example" } });
  issued = 0;
  adapter = async (config) => {
    assert.equal(config.url, "/v1/widget/auth/session");
    assert.equal(config.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(config.data), { widgetKey: "widget", pageUrl: page });
    return { config, status: 200, headers: {}, data: { sessionToken: "new-" + ++issued, expiresIn: 86400 } };
  };
});

test("23h activity extends the same session past 25h and reschedules the original timer", async (t) => {
  await ensureSession("widget", page);
  assert.equal(getSessionExpiresAt(), start + 24 * hour);
  const stop = watchWidgetSession(() => {});
  t.mock.timers.tick(23 * hour);
  adapter = async (config) => {
    assert.equal(config.headers.Authorization, "Bearer new-1");
    return { config, status: 200, headers: expiry(47), data: { messages: [] } };
  };
  await fetchWidgetHistory(getSessionToken());
  t.mock.timers.tick(2 * hour);
  assert.equal(getSessionToken(), "new-1");
  assert.equal(getSessionExpiresAt(), start + 47 * hour);
  t.mock.timers.tick(22 * hour);
  assert.equal(localStorage.getItem("widgetSessionToken"), null);
  stop();
});

test("other-tab extension, delayed storage event, token replacement and unmount", (t) => {
  saveSessionToken("first", 10);
  const observed = [];
  const stop = watchWidgetSession((token, at) => observed.push([token, at]));
  const change = (key) => window.dispatchEvent(Object.assign(new Event("storage"), { key }));
  localStorage.setItem("widgetSessionTokenExpiresAt", start + 20000);
  change("widgetSessionTokenExpiresAt");
  assert.deepEqual(observed.at(-1), ["first", start + 20000]);
  t.mock.timers.tick(10000);
  // The timer fires before either storage event is delivered.
  localStorage.setItem("widgetSessionToken", "other");
  localStorage.setItem("widgetSessionTokenExpiresAt", start + 30000);
  t.mock.timers.tick(10000);
  assert.equal(getSessionToken(), "other");
  assert.deepEqual(observed.at(-1), ["other", start + 30000]);
  localStorage.setItem("widgetSessionTokenExpiresAt", start + 40000);
  t.mock.timers.tick(10000);
  assert.equal(getSessionToken(), "other");
  stop();
  t.mock.timers.tick(10000);
  assert.equal(localStorage.getItem("widgetSessionToken"), "other");
});

test("expiry uses the response TTL and ignores stale, absent, malformed and 401 headers", async () => {
  adapter = async (config) => ({ config, status: 200, headers: {}, data: { sessionToken: "short", expiresIn: 75 } });
  await ensureSession("widget", page);
  assert.equal(getSessionExpiresAt(), start + 75000);
  for (const value of [undefined, null, "", "2099", "bad", "2099-15-12T00:00:00Z"]) syncSessionExpiry("short", 200, value);
  syncSessionExpiry("short", 401, iso(99));
  syncSessionExpiry("another", 200, iso(99));
  assert.equal(getSessionExpiresAt(), start + 75000);
  syncSessionExpiry("short", 404, iso(26));
  syncSessionExpiry("short", 200, iso(25));
  assert.equal(getSessionExpiresAt(), start + 26 * hour);
});

test("JSON, SSE, reconnect and legacy SSE synchronize before consuming the body", async (t) => {
  saveSessionToken("active", 60);
  const signal = new AbortController().signal;
  let hours = 24;
  const calls = [
    () => getGeneration("id", "active", signal),
    () => subscribeGeneration("id", 0, "active", signal, () => false),
    () => subscribeGeneration("id", 4, "active", signal, () => false),
    () => sendWidgetChatMessage({ question: "질문" }),
  ];
  let stream;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.headers.Authorization, "Bearer active");
    return new Response(new ReadableStream({ start(controller) { stream = controller; } }), {
      headers: { ...expiry(hours), "content-type": url.endsWith("/id") ? "application/json" : "text/event-stream" },
    });
  });
  for (const [i, call] of calls.entries()) {
    const pending = call();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(getSessionExpiresAt(), start + hours * hour);
    if (i === 0 || i === 3) stream.enqueue(new TextEncoder().encode(i === 0 ? "{}" : "data: [DONE]\n\n"));
    stream.close();
    await pending;
    hours++;
  }
});

test("Axios errors extend only the authenticated request's own session", async () => {
  saveSessionToken("old", 60);
  for (const status of [401, 429]) {
    adapter = async (config) => {
      const response = { config, status, headers: { "X-Widget-Session-Expires-At": iso(28) }, data: {} };
      throw new axios.AxiosError("HTTP error", "ERR_BAD_REQUEST", config, null, response);
    };
    await assert.rejects(fetchWidgetHistory("old"), { status });
    assert.equal(getSessionExpiresAt(), status === 401 ? start + 60000 : start + 28 * hour);
  }
  saveSessionToken("other", 75);
  await assert.rejects(fetchWidgetHistory("old"), { status: 429 });
  assert.equal(getSessionExpiresAt(), start + 75000);
});

test("a pending session response cannot overwrite a newer tab's token or expiry", async () => {
  const started = Promise.withResolvers();
  const response = Promise.withResolvers();
  adapter = async (config) => {
    started.resolve();
    return { config, status: 200, headers: {}, data: await response.promise };
  };
  const pending = ensureSession("widget", page);
  await started.promise;
  saveSessionToken("other", 300);
  response.resolve({ sessionToken: "late", expiresIn: 86400 });
  assert.equal(await pending, "other");
  assert.equal(getSessionToken(), "other");
  assert.equal(getSessionExpiresAt(), start + 300000);
});

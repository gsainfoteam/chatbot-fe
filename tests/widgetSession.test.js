import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import axios from "axios";
import {
  getSessionExpiresAt, getSessionToken, saveSessionToken, syncSessionExpiry, watchWidgetSession,
} from "../src/api/widgetSession.ts";
import { RESOURCE_PREFIX } from "../src/api/widgetResourcePath.ts";
import { prepareAnswerCitations } from "../src/features/chat/answerCitations.ts";

// Inject only the transport, exercising the real widget Axios interceptors.
let adapter;
axios.defaults.adapter = (config) => adapter(config);
const { ensureSession, fetchWidgetHistory, mapResources, sendWidgetChatMessage } = await import("../src/api/widgetChat.ts");
const { fetchWidgetResource, getGeneration, subscribeGeneration, submitGeneration } = await import("../src/api/widgetGenerations.ts");

const start = Date.parse("2026-12-30T03:00:00Z");
const hour = 3600000;
const iso = (hours) => new Date(start + hours * hour).toISOString();
const expiry = (hours) => ({ "x-widget-session-expires-at": iso(hours) });
const page = "https://host.example/guide";
const paths = [
  "2026-Campus Life_최종.pdf",
  "정보서비스 (Portal zeus 이메일 인터넷 전화 SW License).pdf",
  "(학사) 수강신청 재수강 절차 .pdf",
  "A+B%2BC.pdf",
].map((name) => RESOURCE_PREFIX + encodeURIComponent(name).replaceAll("%2B", "+"));
const download = (path = paths[0]) => fetchWidgetResource(path, "widget", page);
const pdf = (hours = 48) => new Response("pdf", { headers: { ...expiry(hours), "Content-Type": "application/pdf" } });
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

test("old citations and embedded paths use the current token and preserve each server path", async (t) => {
  saveSessionToken("current", 60);
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.Authorization, "Bearer current");
    seen.push(url);
    return pdf();
  });
  for (const url of paths) {
    const source = { type: "url", kind: "document", sessionFingerprint: "old", url };
    const { markdown, sources } = prepareAnswerCitations(`[문서](<${url}>)`, [source]);
    assert.ok(markdown.includes(`<${url}>`));
    assert.equal(mapResources([{ url: url.slice(RESOURCE_PREFIX.length), path: "doc" }])[0].url, url);
    assert.equal(mapResources([{ url, path: "doc" }])[0].url, url);
    assert.equal((await download(sources[0].url)).type, "application/pdf");
  }
  assert.deepEqual(seen, paths.map((path) => window.location.origin + path));
  assert.equal(issued, 0);
  assert.equal(getSessionExpiresAt(), start + 48 * hour);
});

for (const mode of ["missing", "inactive for 24 hours", "401"]) {
  test(`concurrent PDFs share issuance with ${mode} token`, async (t) => {
    if (mode !== "missing") saveSessionToken("old", 86400);
    if (mode.startsWith("inactive")) t.mock.timers.tick(24 * hour);
    const seen = [];
    t.mock.method(globalThis, "fetch", async (_, init) => {
      const auth = init.headers.Authorization;
      seen.push(auth);
      return auth === "Bearer old" ? new Response(null, { status: 401 }) : pdf();
    });
    await Promise.all(paths.map(download));
    assert.equal(issued, 1);
    assert.equal(seen.filter((x) => x === "Bearer old").length, mode === "401" ? paths.length : 0);
    assert.equal(seen.filter((x) => x === "Bearer new-1").length, paths.length);
  });
}

test("a late 401 reuses the replacement token and a late 200 cannot extend it", async (t) => {
  saveSessionToken("stale", 60);
  const deferred = [Promise.withResolvers(), Promise.withResolvers()];
  const calls = [];
  t.mock.method(globalThis, "fetch", async (_, init) => {
    calls.push(init.headers.Authorization);
    return deferred[calls.length - 1]?.promise ?? pdf(30);
  });
  const first = download();
  const second = download();
  await new Promise((resolve) => setImmediate(resolve));
  saveSessionToken("other", 86400);
  deferred[1].resolve(new Response(null, { status: 401, headers: expiry(100) }));
  await second;
  deferred[0].resolve(pdf(99));
  await first;
  assert.equal(issued, 0);
  assert.deepEqual(calls, ["Bearer stale", "Bearer stale", "Bearer other"]);
  assert.equal(getSessionExpiresAt(), start + 30 * hour);
});

for (const status of [401, 403, 404, 429, 504]) {
  test(`PDF ${status} has bounded retries and never replays a question`, async (t) => {
    saveSessionToken("current", 60);
    const fetch = t.mock.method(globalThis, "fetch", async () => new Response("{}", { status, headers: expiry(50) }));
    await assert.rejects(download(), { status });
    assert.equal(fetch.mock.callCount(), status === 401 ? 2 : 1);
    assert.equal(issued, status === 401 ? 1 : 0);
    assert.equal(getSessionToken(), status === 401 ? null : "current");
    assert.equal(getSessionExpiresAt(), status === 401 ? null : start + 50 * hour);
    saveSessionToken("question", 60);
    const before = fetch.mock.callCount();
    await assert.rejects(submitGeneration({ question: "질문" }, [], "question", new AbortController().signal), { status });
    await assert.rejects(sendWidgetChatMessage({ question: "질문" }), { status });
    assert.equal(fetch.mock.callCount(), before + 2);
    assert.equal(issued, status === 401 ? 1 : 0);
  });
}

test("external and escaping URLs cannot trigger issuance or an authenticated request", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => pdf());
  for (const path of ["https://example.com/doc", "//example.com", RESOURCE_PREFIX + "%2e%2e/admin", RESOURCE_PREFIX + "\\bad"]) {
    await assert.rejects(download(path), /Invalid resource path/);
  }
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(issued, 0);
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

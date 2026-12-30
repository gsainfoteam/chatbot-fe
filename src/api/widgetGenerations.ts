import type { ChatImageUpload, PaginatedWidgetMessagesResponse, WidgetMessageResponse } from "./types";
import { GenerationHttpError, parseRetryAfter, createGenerationEventParser, type GenerationEvent, type GenerationRequest, type GenerationSnapshot } from "./generationProtocol.ts";
import { ensureSession } from "./widgetChat.ts";
import { isWidgetResourcePath } from "./widgetResourcePath.ts";
import { clearSessionToken, SESSION_EXPIRY_HEADER, syncSessionExpiry } from "./widgetSession.ts";

const API_BASE = import.meta.env?.VITE_API_BASE_URL || "/api";
const ROOT = "/v1/widget/generations";

async function check(response: Response, token: string): Promise<Response> {
  syncSessionExpiry(token, response.status, response.headers.get(SESSION_EXPIRY_HEADER));
  if (response.ok) return response;
  const details = await response.json().catch(() => ({}));
  throw new GenerationHttpError(response.status, details, parseRetryAfter(response.headers.get("Retry-After")));
}
async function request(path: string, token: string, signal: AbortSignal, init: RequestInit = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  });
  return (await check(response, token)).json();
}
export function submitGeneration(input: GenerationRequest, images: ChatImageUpload[], token: string, signal: AbortSignal): Promise<GenerationSnapshot> {
  if (images.length) {
    const body = new FormData();
    body.append("payload", JSON.stringify({ ...input, images: images.map(({ id }) => ({ id })) }));
    for (const image of images) body.append(`image_${image.id}`, image.file, image.name || `${image.id}.png`);
    return request(ROOT, token, signal, { method: "POST", body });
  }
  return request(ROOT, token, signal, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
}
export function getGeneration(id: string, token: string, signal: AbortSignal): Promise<GenerationSnapshot> {
  return request(`${ROOT}/${encodeURIComponent(id)}`, token, signal);
}
export function findGeneration(requestId: string, token: string, signal: AbortSignal): Promise<GenerationSnapshot> {
  return request(`${ROOT}/by-request/${encodeURIComponent(requestId)}`, token, signal);
}
export function cancelGeneration(id: string, token: string, signal: AbortSignal): Promise<GenerationSnapshot> {
  return request(`${ROOT}/${encodeURIComponent(id)}/cancel`, token, signal, { method: "POST" });
}

/** A quiet or closed socket reconnects; only the server's terminal events mean completion. */
export async function subscribeGeneration(id: string, after: number, token: string, signal: AbortSignal, onEvent: (event: GenerationEvent) => boolean): Promise<void> {
  const idle = new AbortController();
  let idleTimer: ReturnType<typeof setTimeout>;
  const touch = () => { clearTimeout(idleTimer); idleTimer = setTimeout(() => idle.abort(), 45_000); };
  touch();
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    const response = await fetch(`${API_BASE}${ROOT}/${encodeURIComponent(id)}/events?after=${after}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
      signal: AbortSignal.any([signal, idle.signal]),
    });
    await check(response, token);
    if (!response.headers.get("Content-Type")?.includes("text/event-stream") || !response.body) throw new Error("Expected generation SSE");
    reader = response.body.getReader();
    const decoder = new TextDecoder();
    let terminal = false;
    const parse = createGenerationEventParser((event) => { if (!terminal) terminal = onEvent(event); });
    while (!terminal) {
      const result = await reader.read();
      if (result.done) return;
      touch();
      parse(decoder.decode(result.value, { stream: true }));
    }
  } finally {
    clearTimeout(idleTimer!);
    await reader?.cancel().catch(() => {});
    reader?.releaseLock();
  }
}

/** Find exactly the expired generation's answer, never the session's unrelated latest answer. */
export async function findSavedGenerationAnswer(answerId: string, token: string, signal: AbortSignal): Promise<WidgetMessageResponse | null> {
  let cursor: string | null = null;
  const seen = new Set<string>();
  do {
    const query = new URLSearchParams({ limit: "100", ...(cursor ? { cursor } : {}) });
    const page = await request(`/v1/widget/messages?${query}`, token, signal) as PaginatedWidgetMessagesResponse;
    const answer = page.messages?.find((message) => message.id === answerId && message.role === "assistant");
    if (answer) return answer;
    cursor = page.nextCursor;
    if (cursor && seen.has(cursor)) return null;
    if (cursor) seen.add(cursor);
  } while (cursor);
  return null;
}

export async function sessionFingerprint(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Resolve only the exact authenticated resource namespace against the configured API origin. */
export function widgetResourceUrl(path: string): string | null {
  if (!isWidgetResourcePath(path)) return null;
  return new URL(API_BASE, window.location.origin).origin + path;
}

/** Only this read can cross sessions. Never replay a generation or feedback request. */
export async function fetchWidgetResource(path: string, widgetKey: string | null | undefined, pageUrl: string): Promise<Blob> {
  const url = widgetResourceUrl(path);
  if (!url) throw new Error("Invalid resource path");
  for (let attempt = 0; ; attempt++) {
    const token = await ensureSession(widgetKey, pageUrl);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status === 401) {
      clearSessionToken(token);
      if (attempt === 0) {
        await response.body?.cancel().catch(() => {});
        continue;
      }
    }
    await check(response, token);
    return response.blob();
  }
}

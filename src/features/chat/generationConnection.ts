import type { ChatImageUpload } from "../../api/types";
import { applyGenerationEvent, GenerationHttpError, isGenerationTerminal, type GenerationEvent, type GenerationRequest, type GenerationSnapshot } from "../../api/generationProtocol.ts";

export interface PendingGenerationRequest extends GenerationRequest {
  generationId?: string;
  attempted?: boolean;
  cancelRequested?: boolean;
}
export class GenerationConnectionError extends Error {
  code: string;
  constructor(code: string) { super(code); this.code = code; }
}
interface GenerationApi {
  submitGeneration(input: GenerationRequest, images: ChatImageUpload[], token: string, signal: AbortSignal): Promise<GenerationSnapshot>;
  findGeneration(id: string, token: string, signal: AbortSignal): Promise<GenerationSnapshot>;
  getGeneration(id: string, token: string, signal: AbortSignal): Promise<GenerationSnapshot>;
  cancelGeneration(id: string, token: string, signal: AbortSignal): Promise<GenerationSnapshot>;
  subscribeGeneration(id: string, after: number, token: string, signal: AbortSignal, onEvent: (event: GenerationEvent) => boolean): Promise<void>;
}
interface Options {
  api: GenerationApi;
  token: string;
  signal: AbortSignal;
  currentToken(): string | null;
  getRequest(): PendingGenerationRequest;
  saveRequest(patch: Partial<PendingGenerationRequest>): void;
  loadImages(): Promise<ChatImageUpload[]>;
  onSnapshot(snapshot: GenerationSnapshot): void;
  onStatus(text: string): void;
  onContentEvent?(generationId: string, lastEventId: number): void;
  /** Injectable clock keeps retry policy tests deterministic. */
  wait?: (ms: number, signal: AbortSignal) => Promise<void>;
}
export function waitForRetry(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

/** Reconnects a single accepted job. It never falls back to the legacy chat POST. */
export async function runGenerationConnection(options: Options): Promise<GenerationSnapshot> {
  const { api, token, signal } = options;
  const wait = options.wait ?? waitForRetry;
  let failures = 0;
  let cancellingUnknownSince: number | undefined;
  let invalidStreams = 0;
  while (true) {
    signal.throwIfAborted();
    if (options.currentToken() !== token) throw new GenerationConnectionError("SESSION_EXPIRED");
    try {
      let request = options.getRequest();
      let snapshot: GenerationSnapshot;
      if (request.generationId) {
        snapshot = await api.getGeneration(request.generationId, token, signal);
      } else {
        try {
          snapshot = await api.findGeneration(request.clientRequestId, token, signal);
        } catch (error) {
          if (!(error instanceof GenerationHttpError) || error.status !== 404) throw error;
          request = options.getRequest();
          if (request.cancelRequested) {
            if (!request.attempted) throw new GenerationConnectionError("CANCELLED_BEFORE_SUBMIT");
            // A timed-out POST may still commit. Do not create a fresh job just to cancel it.
            cancellingUnknownSince ??= Date.now();
            if (Date.now() - cancellingUnknownSince > 60_000) throw new GenerationConnectionError("ACCEPTANCE_UNKNOWN");
            options.onStatus("질문 접수 여부를 확인하고 있어요");
            await wait(1000, signal);
            continue;
          }
          // A missing lookup after a POST does not prove that the server rejected it.
          // Reconnects (including reloads) may look up this request, never post it again.
          if (request.attempted) throw new GenerationConnectionError("ACCEPTANCE_UNKNOWN");
          const images = await options.loadImages();
          signal.throwIfAborted();
          if (options.getRequest().cancelRequested) continue;
          if (options.currentToken() !== token) throw new GenerationConnectionError("SESSION_EXPIRED");
          // Persist this marker before POST, including when the response is lost to a reload.
          options.saveRequest({ attempted: true });
          const { clientRequestId, conversationId, kind, question, originalAnswerMessageId } = request;
          snapshot = await api.submitGeneration({ clientRequestId, ...(conversationId ? { conversationId } : {}), kind, ...(question ? { question } : {}), ...(originalAnswerMessageId ? { originalAnswerMessageId } : {}) }, images, token, signal);
        }
      }
      if (snapshot.clientRequestId !== request.clientRequestId || typeof snapshot.generationId !== "string" ||
          (request.generationId && request.generationId !== snapshot.generationId) ||
          !Number.isSafeInteger(snapshot.lastEventId) || snapshot.lastEventId < 0 ||
          typeof snapshot.text !== "string" || !Array.isArray(snapshot.sources) || !Array.isArray(snapshot.steps) ||
          !["queued", "running", "cancelling", "completed", "failed", "cancelled"].includes(snapshot.status) ||
          (snapshot.status === "completed" && !snapshot.answerMessageId)) throw new GenerationConnectionError("INVALID_SNAPSHOT");
      if (!request.generationId) options.saveRequest({ generationId: snapshot.generationId });
      options.onSnapshot(snapshot);
      if (isGenerationTerminal(snapshot.status)) return snapshot;
      request = options.getRequest();
      if (request.cancelRequested && snapshot.status !== "cancelling") {
        snapshot = await api.cancelGeneration(snapshot.generationId, token, signal);
        options.onSnapshot(snapshot);
        if (isGenerationTerminal(snapshot.status)) return snapshot;
      }
      const before = snapshot.lastEventId;
      // Explicit cancel interrupts only the subscription; the worker is cancelled by the API above.
      const subscription = new AbortController();
      const combined = AbortSignal.any([signal, subscription.signal]);
      const wasCancelling = !!request.cancelRequested;
      const checkCancel = setInterval(() => {
        if (!wasCancelling && options.getRequest().cancelRequested) subscription.abort();
        if (options.currentToken() !== token) subscription.abort();
      }, 100);
      let streamError: unknown;
      try {
        await api.subscribeGeneration(snapshot.generationId, snapshot.lastEventId, token, combined, (event) => {
          const next = applyGenerationEvent(snapshot, event);
          if (next === snapshot) return isGenerationTerminal(snapshot.status);
          if (event.type === "content" && snapshot.status !== "cancelling") options.onContentEvent?.(next.generationId, next.lastEventId);
          snapshot = next;
          options.onSnapshot(snapshot);
          return isGenerationTerminal(snapshot.status);
        });
      } catch (error) {
        streamError = error;
      } finally {
        clearInterval(checkCancel);
      }
      if (isGenerationTerminal(snapshot.status)) return snapshot;
      if (options.getRequest().cancelRequested && !wasCancelling) continue;
      if (streamError instanceof GenerationHttpError) throw streamError;
      // Repeated malformed streams fall back to a paused, explicitly resumable state.
      if (streamError instanceof Error && /Invalid|mismatch|gap|Unknown|Expected|Oversized/.test(streamError.message)) {
        if (++invalidStreams >= 3) throw new GenerationConnectionError("INVALID_STREAM");
      }
      if (snapshot.lastEventId > before) failures = 0;
      options.onStatus("연결을 다시 확인하고 있어요");
      const cancelled = !!options.getRequest().cancelRequested;
      for (let left = Math.min(1000 * 2 ** failures++, 10_000); left > 0; left -= 1000) {
        await wait(Math.min(left, 1000), signal);
        if (!cancelled && options.getRequest().cancelRequested) break;
      }
    } catch (error) {
      if (signal.aborted) throw error;
      if (error instanceof GenerationConnectionError) throw error;
      if (error instanceof GenerationHttpError) {
        if (error.status === 401) throw new GenerationConnectionError("SESSION_EXPIRED");
        if (error.code === "EVENTS_EXPIRED") {
          options.onStatus("저장된 답변을 다시 불러오고 있어요");
          await wait(250, signal);
          continue;
        }
        if (error.status !== 429 && error.status < 500) throw error;
      }
      options.onStatus(error instanceof GenerationHttpError && error.status === 429
        ? "요청이 많아 잠시 후 다시 연결할게요"
        : "연결을 다시 확인하고 있어요");
      const delay = error instanceof GenerationHttpError && error.status === 429
        ? error.retryAfterMs : Math.min(1000 * 2 ** failures++, 10_000);
      // Observe an explicit stop promptly even during a long Retry-After wait.
      const cancelled = !!options.getRequest().cancelRequested;
      for (let left = delay; left > 0; left -= 1000) {
        await wait(Math.min(left, 1000), signal);
        if (!cancelled && options.getRequest().cancelRequested) break;
      }
    }
  }
}

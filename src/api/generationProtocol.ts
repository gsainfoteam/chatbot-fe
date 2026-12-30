/** Wire contract for /api/v1/widget/generations. Kept independent of browser state. */
export type GenerationStatus = "queued" | "running" | "cancelling" | "completed" | "failed" | "cancelled";
export interface GenerationSource {
  id: string;
  kind: "document" | "notice" | "web" | "image";
  title: string;
  url: string;
  official?: boolean;
}
export interface GenerationStep {
  id: string;
  kind: string;
  label: string;
  status: string;
  thought?: string;
  resultCount?: number;
}
export interface GenerationSnapshot {
  generationId: string;
  clientRequestId: string;
  kind: "chat" | "regenerate";
  originalAnswerMessageId: string | null;
  status: GenerationStatus;
  userMessageId: string | null;
  answerMessageId: string | null;
  text: string;
  sources: GenerationSource[];
  steps: GenerationStep[];
  lastEventId: number;
  error: { code: string; message: string } | null;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
  expiresAt: string | null;
}
export interface GenerationRequest {
  clientRequestId: string;
  /** Stable conversation UUID, separate from retry identity. Omit for legacy widgets. */
  conversationId?: string;
  kind: "chat" | "regenerate";
  question?: string;
  originalAnswerMessageId?: string;
}
export interface GenerationEvent {
  id: number;
  type: string;
  data: Record<string, unknown> & { generationId: string };
}
export const isGenerationTerminal = (status: GenerationStatus) =>
  status === "completed" || status === "failed" || status === "cancelled";

/** Incremental SSE framing, including CRLF, comments, multiline data and split network reads. */
export function createGenerationEventParser(onEvent: (event: GenerationEvent) => void) {
  let pending = "";
  let id = "";
  let type = "message";
  let data: string[] = [];
  let dataSize = 0;
  const line = (value: string) => {
    if (!value) {
      if (data.length) {
        let parsed: GenerationEvent["data"];
        try { parsed = JSON.parse(data.join("\n")); }
        catch { throw new Error("Invalid generation JSON"); }
        const seq = Number(id);
        if (!/^\d+$/.test(id) || !Number.isSafeInteger(seq) || seq <= 0 ||
            !parsed || typeof parsed.generationId !== "string") throw new Error("Invalid generation event");
        onEvent({ id: seq, type, data: parsed });
      }
      id = ""; type = "message"; data = []; dataSize = 0;
      return;
    }
    if (value.startsWith(":")) return;
    const colon = value.indexOf(":");
    const key = colon < 0 ? value : value.slice(0, colon);
    const raw = colon < 0 ? "" : value.slice(colon + 1);
    const field = raw.startsWith(" ") ? raw.slice(1) : raw;
    if (key === "id") id = field;
    else if (key === "event") type = field;
    else if (key === "data") {
      dataSize += field.length;
      if (dataSize > 2_000_000) throw new Error("Oversized generation event");
      data.push(field);
    }
  };
  return (chunk: string) => {
    pending += chunk;
    let start = 0;
    for (let i = 0; i < pending.length; i++) {
      if (pending[i] !== "\r" && pending[i] !== "\n") continue;
      if (pending[i] === "\r" && i === pending.length - 1) break;
      line(pending.slice(start, i));
      if (pending[i] === "\r" && pending[i + 1] === "\n") i++;
      start = i + 1;
    }
    pending = pending.slice(start);
    if (pending.length > 2_000_000) throw new Error("Oversized generation event");
    // An unterminated event at EOF is deliberately discarded; the snapshot recovers it.
  };
}

export function applyGenerationEvent(snapshot: GenerationSnapshot, event: GenerationEvent): GenerationSnapshot {
  if (event.data.generationId !== snapshot.generationId) throw new Error("Generation mismatch");
  if (event.id <= snapshot.lastEventId || isGenerationTerminal(snapshot.status)) return snapshot;
  if (event.id !== snapshot.lastEventId + 1) throw new Error("Generation event gap");
  const next = { ...snapshot, lastEventId: event.id };
  switch (event.type) {
    case "content":
      if (typeof event.data.delta !== "string") throw new Error("Invalid content");
      if (snapshot.status !== "cancelling") next.text += event.data.delta;
      break;
    case "sources":
      if (!Array.isArray(event.data.sources)) throw new Error("Invalid sources");
      next.sources = event.data.sources as GenerationSource[];
      break;
    case "step": {
      const step = event.data.step as GenerationStep;
      if (!step || typeof step.id !== "string" || typeof step.label !== "string") throw new Error("Invalid step");
      // Keep the original process order when an existing tool finishes.
      next.steps = snapshot.steps.some((item) => item.id === step.id)
        ? snapshot.steps.map((item) => item.id === step.id ? step : item)
        : [...snapshot.steps, step];
      break;
    }
    case "status":
      if (!["queued", "running", "cancelling"].includes(String(event.data.status))) throw new Error("Invalid status");
      next.status = event.data.status as GenerationStatus;
      break;
    case "completed":
      if (typeof event.data.answerMessageId !== "string" || !event.data.answerMessageId) throw new Error("Invalid answer ID");
      next.status = "completed";
      next.answerMessageId = event.data.answerMessageId;
      break;
    case "failed": {
      const error = (event.data.error ?? event.data) as { code: string; message: string };
      next.status = "failed";
      next.error = { code: error.code, message: error.message };
      break;
    }
    case "cancelled": next.status = "cancelled"; break;
    default: throw new Error("Unknown generation event");
  }
  return next;
}

export function generationFailureMessage(code?: string): string {
  switch (code) {
    case "SERVER_INTERRUPTED": return "서버 업데이트 또는 일시적인 중단으로 답변을 끝까지 생성하지 못했어요. 질문을 다시 보내 주세요.";
    case "GENERATION_TIMEOUT": return "답변 생성 시간이 초과됐어요. 받은 내용은 유지했어요. 질문을 다시 보내 주세요.";
    case "ACCEPTANCE_UNKNOWN": return "질문이 접수됐는지 확인할 수 없어 자동으로 다시 보내지 않았어요. 다시 연결하면 접수 여부를 확인해요.";
    case "SESSION_EXPIRED": return "세션이 만료되어 답변을 다시 연결하지 못했어요. 받은 내용은 유지했어요.";
    case "MISSING_IMAGES": return "원본 첨부 이미지를 찾지 못했어요. 이미지를 다시 첨부해 질문해 주세요.";
    case "IDEMPOTENCY_CONFLICT": return "저장된 요청과 서버 요청이 일치하지 않아 자동 재전송을 중단했어요.";
    case "GENERATION_EXPIRED": return "답변 복구 기간이 만료되었어요. 받은 내용은 유지했어요.";
    case "STORAGE_UNAVAILABLE": return "요청 복구 정보를 저장하지 못해 질문을 보내지 않았어요. 브라우저 저장 공간을 확인해 주세요.";
    default: return "답변을 끝까지 받지 못했어요. 받은 내용은 유지했어요.";
  }
}

export class GenerationHttpError extends Error {
  status: number;
  code: string;
  retryAfterMs: number;
  details: Record<string, unknown>;
  constructor(status: number, details: Record<string, unknown> = {}, retryAfterMs = 1000) {
    super(typeof details.message === "string" ? details.message : `Generation HTTP ${status}`);
    this.status = status;
    this.code = typeof details.code === "string" ? details.code : "";
    this.retryAfterMs = retryAfterMs;
    this.details = details;
  }
}
export function parseRetryAfter(value: string | null, now = Date.now()): number {
  if (!value) return 1000;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : 1000;
}

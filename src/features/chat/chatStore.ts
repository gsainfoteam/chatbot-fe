// 홈(채팅 앱) 상태 저장소.
// - 대화 기록(threads)은 localStorage에 저장합니다. 백엔드에는 대화 목록 API가 없고
//   메시지가 위젯 세션 단위로만 저장되기 때문입니다.
// - 답변 스트리밍·피드백·재생성은 컴포넌트 밖(이 모듈)에서 처리해서
//   홈 → 스레드 화면으로 이동하는 중에도 스트림이 끊기지 않습니다.
//
// TODO(BE 연결): 프로토타입이라 아래는 비워 두었습니다. 백엔드 API가 생기면 여기서 연결합니다.
// - 대화 목록/메시지 조회·저장 API → localStorage 저장(loadThreads/persistNow)을 서버 조회로 교체
// - 여러 탭/기기 간 동기화 (지금은 탭마다 localStorage 사본을 따로 가짐)
// - 저장 용량 초과 처리 (지금은 저장 실패를 로그만 남김)
// - 후속 질문 제안(ThreadMessage.followUps) 수신

import { useEffect, useSyncExternalStore } from "react";
import {
  createWidgetSession,
  fetchSuggestedQuestions,
  getSessionToken,
  saveSessionToken,
  submitMessageFeedback,
} from "@/api/widgetChat";
import type { ChatImageUpload, SuggestedQuestionResponse } from "@/api/types";
import { getWidgetKey, getWidgetPageUrl } from "./widgetKey";
import { revokeAttachmentUrls, type ChatImageAttachment } from "./imageAttachments";
import { deleteChatImages, loadChatImages, resumeImageDeletions, saveChatImages } from "./imageStorage";
import type {
  LocalGeneration,
  ChatFeedback,
  ChatFeedbackComment,
  ChatMessageImage,
  ChatThread,
  StreamingState,
  ThreadMessage,
} from "./types";

import * as generationApi from "@/api/widgetGenerations";
import { GenerationHttpError, generationFailureMessage, isGenerationTerminal, type GenerationSnapshot, type GenerationSource } from "@/api/generationProtocol";
import { GenerationConnectionError, runGenerationConnection } from "./generationConnection";
import { recordGenerationApply, recordGenerationReceive } from "./generationTiming";
import { completedAnswerDuration } from "./answerDuration";
import { ANSWER_PREPARING, generationProgressText } from "./generationProgress";

const STORAGE_KEY = "gist-chatbot:threads";
const STORAGE_VERSION = 1;
const MAX_THREADS = 100;
const TITLE_MAX_LENGTH = 40;

export const ERROR_NO_WIDGET_KEY =
  "챗봇 설정(위젯 키)을 찾을 수 없어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.";
export const ERROR_ANSWER_FAILED =
  "죄송해요. 답변을 받는 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.";
export const STOPPED_SUFFIX = "\n\n_(응답이 중지되었어요)_";
export const STOPPED_TEXT = "응답이 중지되었어요.";

export interface ChatState {
  threads: ChatThread[];
  /** threadId → 진행 중인 답변 생성 상태 */
  streaming: Record<string, StreamingState>;
  /** 피드백 요청 중인 messageId 집합 (중복 클릭 방지) */
  feedbackBusy: Record<string, true>;
}

// ---------------------------------------------------------------------------
// 저장/복원
// ---------------------------------------------------------------------------

function isThread(value: unknown): value is ChatThread {
  if (!value || typeof value !== "object") return false;
  const t = value as Partial<ChatThread>;
  return (
    typeof t.id === "string" &&
    typeof t.title === "string" &&
    typeof t.createdAt === "number" &&
    typeof t.updatedAt === "number" &&
    Array.isArray(t.messages)
  );
}

/** localStorage에는 id·이름만 남긴다. blob: URL은 새로고침 후 깨지고, 바이트를 넣으면 용량을 넘긴다. */
function persistedThreads(threads: ChatThread[]): ChatThread[] {
  return threads.map((thread) => ({
    ...thread,
    messages: thread.messages.map((message) => {
      if (!message.images?.length) return message;
      return {
        ...message,
        images: message.images.map(({ id, name }) => ({ id, name })),
      };
    }),
  }));
}

function sanitizeImages(value: unknown): ChatMessageImage[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const images: ChatMessageImage[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const image = item as { id?: unknown; name?: unknown };
    if (typeof image.id !== "string" || image.id.length === 0) continue;
    if (typeof image.name !== "string" || image.name.length === 0) continue;
    images.push({ id: image.id, name: image.name, storageStatus: "loading" });
  }
  return images.length > 0 ? images : undefined;
}

function revokeThreadImages(thread: ChatThread | undefined): void {
  if (!thread) return;
  for (const message of thread.messages) {
    revokeAttachmentUrls(message.images);
  }
}

function removeThreadImages(thread: ChatThread): void {
  revokeThreadImages(thread);
  void deleteChatImages(thread.id).catch((error) => {
    // The persisted cleanup job is retried on the next page load.
    console.error("Failed to delete stored chat images:", error);
  });
}

function isMessage(value: unknown): value is ThreadMessage {
  if (!value || typeof value !== "object") return false;
  const m = value as Partial<ThreadMessage>;
  return (
    typeof m.id === "string" &&
    (m.role === "user" || m.role === "assistant") &&
    typeof m.text === "string" &&
    typeof m.createdAt === "number"
  );
}

/** 저장된 대화 목록 복원. 깨진 대화/메시지는 그 항목만 버리고 나머지는 살린다. */
function loadThreads(): ChatThread[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: number; threads?: unknown };
    if (!Array.isArray(parsed.threads)) return [];
    return parsed.threads.filter(isThread).map((thread) => ({
      ...thread,
      // 생성 중인 빈 말풍선도 요청 ID와 함께 복구한다.
      messages: thread.messages
        .filter((m) => isMessage(m) && (m.role === "user" || m.text.trim().length > 0 || !!m.generation?.clientRequestId))
        .map((message) => ({
          ...message,
          // 이전 blob: URL은 버리고, 대화를 열 때 원본에서 새 URL을 만든다
          images: sanitizeImages(message.images),
        })),
    }));
  } catch {
    return [];
  }
}

let persistTimer: number | null = null;

function persistNow(): boolean {
  if (persistTimer !== null) {
    window.clearTimeout(persistTimer);
    persistTimer = null;
  }
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_VERSION,
        threads: persistedThreads(state.threads),
      }),
    );
  } catch (error) {
    // TODO(BE 연결): 저장 용량 초과(QuotaExceededError) 처리. 서버 저장으로 바뀌면 불필요
    console.error("Failed to persist chat threads:", error);
    return false;
  }
  return true;
}

// 스트리밍 중에는 청크마다 저장하지 않도록 잠깐 모아서 저장
function schedulePersist(): void {
  if (persistTimer !== null) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    persistNow();
  }, 250);
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    generationRuntimes.forEach((runtime) => runtime.flush());
    persistNow();
  });
  // TODO(BE 연결): 다른 탭/기기에서 바뀐 대화 목록 동기화 (storage 이벤트 또는 서버 재조회)
}

// ---------------------------------------------------------------------------
// 상태
// ---------------------------------------------------------------------------

let state: ChatState = {
  threads: loadThreads(),
  streaming: {},
  feedbackBusy: {},
};

const listeners = new Set<() => void>();

resumeImageDeletions();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function setState(patch: Partial<ChatState>): void {
  state = { ...state, ...patch };
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): ChatState {
  return state;
}

export function useChatStore(): ChatState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useThread(threadId: string | undefined): ChatThread | undefined {
  useEffect(() => {
    if (threadId) void restoreThreadImages(threadId);
  }, [threadId]);
  return useSyncExternalStore(
    subscribe,
    () => (threadId ? state.threads.find((t) => t.id === threadId) : undefined),
    () => undefined,
  );
}

export function useStreaming(threadId: string | undefined): StreamingState | undefined {
  return useSyncExternalStore(
    subscribe,
    () => (threadId ? state.streaming[threadId] : undefined),
    () => undefined,
  );
}

export function getChatState(): ChatState {
  return state;
}

/**
 * 어느 대화든 답변을 생성 중인지. 위젯 세션이 하나뿐이라 동시에 한 질문만 보낼 수 있다
 * (동시에 보내면 서버 대화 맥락이 섞이고 메시지 ID가 다른 대화에 붙을 수 있다).
 */
export function hasActiveStream(
  streaming: ChatState["streaming"] = state.streaming,
): boolean {
  return Object.keys(streaming).length > 0;
}

// ---------------------------------------------------------------------------
// 내부 헬퍼
// ---------------------------------------------------------------------------

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function makeThreadTitle(text: string): string {
  const compact = text.replace(/\s+/g, " ").trim();
  return compact.length > TITLE_MAX_LENGTH
    ? `${compact.slice(0, TITLE_MAX_LENGTH)}…`
    : compact;
}

function updateThreads(updater: (threads: ChatThread[]) => ChatThread[]): void {
  setState({ threads: updater(state.threads) });
  schedulePersist();
}

function updateThread(
  threadId: string,
  updater: (thread: ChatThread) => ChatThread,
): void {
  updateThreads((threads) =>
    threads.map((thread) => (thread.id === threadId ? updater(thread) : thread)),
  );
}

function updateMessage(
  threadId: string,
  messageId: string,
  updater: (message: ThreadMessage) => ThreadMessage,
): void {
  updateThread(threadId, (thread) => ({
    ...thread,
    messages: thread.messages.map((message) =>
      message.id === messageId ? updater(message) : message,
    ),
  }));
}

function appendMessage(threadId: string, message: ThreadMessage): void {
  updateThread(threadId, (thread) => ({
    ...thread,
    updatedAt: message.createdAt,
    messages: [...thread.messages, message],
  }));
}

function getMessage(threadId: string, messageId: string): ThreadMessage | undefined {
  return state.threads
    .find((thread) => thread.id === threadId)
    ?.messages.find((message) => message.id === messageId);
}

const restoringImages = new Map<string, Promise<void>>();

/** Only load blobs for an opened thread, and never resurrect a deleted thread. */
async function restoreThreadImages(threadId: string): Promise<void> {
  if (restoringImages.has(threadId)) return restoringImages.get(threadId);
  const thread = state.threads.find((item) => item.id === threadId);
  if (!thread?.messages.some((message) => message.images?.some((image) => !image.previewUrl))) return;

  const task = (async () => {
    try {
      const records = new Map((await loadChatImages(threadId)).map((image) => [image.id, image]));
      updateThread(threadId, (current) => ({
        ...current,
        messages: current.messages.map((message) => ({
          ...message,
          images: message.images?.map((image) => {
            if (image.previewUrl) return image;
            const record = records.get(image.id);
            if (!record || !(record.blob instanceof Blob) || record.blob.size === 0) {
              return { ...image, storageStatus: "missing" };
            }
            return { ...image, previewUrl: URL.createObjectURL(record.blob), storageStatus: "saved" };
          }),
        })),
      }));
    } catch (error) {
      console.error("Failed to restore chat images:", error);
      updateThread(threadId, (current) => ({
        ...current,
        messages: current.messages.map((message) => ({
          ...message,
          images: message.images?.map((image) => image.previewUrl ? image : { ...image, storageStatus: "error" }),
        })),
      }));
    }
  })();
  restoringImages.set(threadId, task);
  try {
    await task;
  } finally {
    restoringImages.delete(threadId);
  }
}

async function persistMessageImages(threadId: string, messageId: string, images: ChatImageAttachment[]): Promise<void> {
  try {
    await saveChatImages(threadId, images);
    updateMessage(threadId, messageId, (message) => ({
      ...message,
      images: message.images?.map((image) => ({ ...image, storageStatus: "saved" })),
    }));
  } catch (error) {
    console.error("Failed to store chat images:", error);
    updateMessage(threadId, messageId, (message) => ({
      ...message,
      images: message.images?.map((image) => ({ ...image, storageStatus: "error" })),
    }));
  }
}

const generationRuntimes = new Map<string, { flush: () => void; cancel: () => void }>();

function setStreaming(threadId: string, value: StreamingState | null): void {
  const next = { ...state.streaming };
  if (value) next[threadId] = value;
  else delete next[threadId];
  setState({ streaming: next });
}

function startStreaming(threadId: string, messageId: string): AbortController {
  const controller = new AbortController();
  const task = getMessage(threadId, messageId)?.generation;
  setStreaming(threadId, { messageId, statusText: task?.attempted
    ? "저장된 답변을 다시 불러오고 있어요"
    : ANSWER_PREPARING });

  return controller;
}

function patchStatus(threadId: string, statusText: string): void {
  const current = state.streaming[threadId];
  if (!current || current.statusText === statusText) return;
  setStreaming(threadId, { ...current, statusText });
}

function finishStreaming(threadId: string): void {
  setStreaming(threadId, null);
}

function setFeedbackBusy(messageId: string, busy: boolean): void {
  const next = { ...state.feedbackBusy };
  if (busy) next[messageId] = true;
  else delete next[messageId];
  setState({ feedbackBusy: next });
}

let sessionRequest: Promise<void> | null = null;
async function ensureSession(widgetKey: string): Promise<void> {
  if (getSessionToken()) return;
  sessionRequest ??= createWidgetSession({ widgetKey, pageUrl: getWidgetPageUrl() })
    .then((session) => saveSessionToken(session.sessionToken, session.expiresIn))
    .finally(() => { sessionRequest = null; });
  await sessionRequest;
}

// ---------------------------------------------------------------------------
// 공개 액션
// ---------------------------------------------------------------------------

/**
 * 질문 전송. threadId가 없으면 새 대화를 만들고 그 ID를 돌려줍니다.
 * 스트리밍은 백그라운드로 이어지므로 호출 측은 바로 /c/:id 로 이동해도 됩니다.
 * 전송할 수 없는 상태(질문·이미지가 둘 다 없음, 어느 대화든 답변 생성 중)면 null.
 * options.prompt가 있으면 말풍선·대화 제목은 rawText로 두고, 채팅 요청에는 prompt를 보냅니다
 * (추천 질문: 보이는 질문과 실제로 보낼 요청문이 다름).
 */
export function sendMessage(
  threadId: string | null,
  rawText: string,
  options?: { prompt?: string | null; images?: ChatImageAttachment[] },
): string | null {
  const text = rawText.trim();
  const images = options?.images ?? [];
  if (!text && images.length === 0) return null;
  if (hasActiveStream()) return null;

  const now = Date.now();
  let id = threadId;
  if (!id) {
    id = uid();
    const titleSource =
      text || (images.length === 1 ? images[0].name : "이미지 첨부");
    const thread: ChatThread = {
      id,
      title: makeThreadTitle(titleSource),
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    updateThreads((threads) => {
      const next = [thread, ...threads];
      for (const dropped of next.slice(MAX_THREADS)) removeThreadImages(dropped);
      return next.slice(0, MAX_THREADS);
    });
  }

  // Assign once, including older local threads with non-UUID UI IDs.
  // Pending legacy requests keep their original payload for idempotent recovery.
  const existingThread = state.threads.find((thread) => thread.id === id);
  if (!existingThread) return null;
  const conversationId = existingThread.conversationId ?? crypto.randomUUID();
  if (!existingThread.conversationId)
    updateThread(id, (thread) => ({ ...thread, conversationId }));

  const userMessageId = uid();
  appendMessage(id, {
    id: userMessageId,
    role: "user",
    text,
    createdAt: now,
    ...(images.length > 0
      ? {
          images: images.map(({ id: imageId, name, previewUrl }) => ({
            id: imageId,
            name,
            previewUrl,
            storageStatus: "saving",
          })),
        }
      : {}),
  });

  // Save metadata immediately; generation acceptance waits for committed image bytes.
  persistNow();
  const imageSave = images.length ? persistMessageImages(id, userMessageId, images) : Promise.resolve();

  const widgetKey = getWidgetKey();
  if (!widgetKey) {
    appendMessage(id, {
      id: uid(),
      role: "assistant",
      text: ERROR_NO_WIDGET_KEY,
      createdAt: Date.now(),
      error: true,
    });
    return id;
  }

  const assistantId = uid();
  const request: LocalGeneration = { clientRequestId: uid(), conversationId, kind: "chat", question: options?.prompt?.trim() || text, userMessageId, phase: "active", startedAt: now };
  appendMessage(id, {
    id: assistantId,
    role: "assistant",
    text: "",
    sources: [],
    generation: request,
    createdAt: Date.now(),
  });

  // Commit attachment bytes before network acceptance so an interrupted upload can be retried.
  void connectGeneration(id, assistantId, images, imageSave);
  return id;
}

/**
 * 홈 '요즘 뜨는 질문'용 추천 질문 조회. 위젯 세션이 필요해 없으면 먼저 발급받는다.
 * 위젯 키가 없거나 요청이 실패하면 빈 배열 (화면에서는 기본 질문을 보여준다).
 */
export async function loadSuggestedQuestions(): Promise<SuggestedQuestionResponse[]> {
  const widgetKey = getWidgetKey();
  if (!widgetKey || hasActiveStream()) return [];
  try {
    await ensureSession(widgetKey);
    return await fetchSuggestedQuestions();
  } catch (error) {
    console.error("Failed to load suggested questions:", error);
    return [];
  }
}

/** One runtime owns a durable request; closing a subscription never cancels the worker. */
async function connectGeneration(
  threadId: string,
  messageId: string,
  uploads: ChatImageUpload[] = [],
  imageSave: Promise<void> = Promise.resolve(),
): Promise<void> {
  const initial = getMessage(threadId, messageId)?.generation;
  if (!initial || generationRuntimes.has(threadId)) return;
  let task = { ...initial, phase: "active" as LocalGeneration["phase"] };
  let token: string | null = null;
  let pending: GenerationSnapshot | undefined;
  let flushTimer: ReturnType<typeof setTimeout> | undefined;
  const controller = startStreaming(threadId, messageId);
  const saveTask = (patch: Partial<LocalGeneration>, required = true) => {
    task = { ...task, ...patch };
    updateMessage(threadId, messageId, (message) => ({ ...message, generation: task }));
    if (!persistNow() && required) throw new GenerationConnectionError("STORAGE_UNAVAILABLE");
  };
  const flush = () => {
    clearTimeout(flushTimer);
    flushTimer = undefined;
    if (!pending) return;
    const snapshot = pending;
    pending = undefined;
    const terminal = isGenerationTerminal(snapshot.status);
    const notice = snapshot.status === "cancelled" ? STOPPED_TEXT
      : snapshot.status === "failed" ? generationFailureMessage(snapshot.error?.code) : undefined;
    task = { ...task, generationId: snapshot.generationId, status: snapshot.status,
      phase: terminal ? "finished" : "active" };
    const original = task.original;
    if (terminal) task = { ...task, original: undefined };
    recordGenerationApply(snapshot.generationId);
    updateThread(threadId, (thread) => ({
      ...thread,
      messages: thread.messages.map((message) => {
        if (message.id === task.userMessageId && snapshot.userMessageId && message.serverId !== snapshot.userMessageId) return { ...message, serverId: snapshot.userMessageId };
        if (message.id !== messageId) return message;
        if (terminal && snapshot.status !== "completed" && original) {
          return { ...original, generation: task, regenerationAttempted: true, regenerationError: notice };
        }
        return { ...message, text: snapshot.text, error: false,
          sources: snapshot.sources.map((source) => ({ type: source.kind === "image" ? "image" : "url",
            kind: source.kind, title: source.title, url: source.url, sessionFingerprint: task.sessionFingerprint })),
          serverId: snapshot.status === "completed" ? snapshot.answerMessageId ?? undefined : undefined,
          generation: task, generationSteps: snapshot.steps, generationNotice: notice,
          answerDurationMs: completedAnswerDuration(snapshot, task.startedAt, Date.now()),
          ...(task.kind === "regenerate" ? { regenerationAttempted: true,
            regeneratedAnswer: snapshot.status === "completed", feedback: null, feedbackComment: undefined,
            followUps: undefined, regenerationError: undefined } : {}),
        };
      }),
    }));
    if (!terminal) {
      patchStatus(threadId, snapshot.status === "cancelling" || task.cancelRequested ? "답변 생성을 멈추고 있어요"
        : snapshot.status === "queued" ? ANSWER_PREPARING : generationProgressText(snapshot.steps));
    }
    if (terminal) persistNow();
  };
  const onSnapshot = (snapshot: GenerationSnapshot) => {
    const immediate = !task.status || task.status !== snapshot.status || isGenerationTerminal(snapshot.status);
    pending = snapshot;
    if (immediate) flush();
    else flushTimer ??= setTimeout(flush, 40);
  };
  generationRuntimes.set(threadId, { flush, cancel: () => {
    saveTask({ cancelRequested: true }, false);
    patchStatus(threadId, "답변 생성을 멈추고 있어요");
  } });
  try {
    saveTask({ phase: "active" });
    await imageSave;
    if (!task.sessionFingerprint) {
      const widgetKey = getWidgetKey();
      if (!widgetKey) throw new GenerationConnectionError("NO_WIDGET_KEY");
      await ensureSession(widgetKey);
    }
    token = getSessionToken();
    if (!token) throw new GenerationConnectionError("SESSION_EXPIRED");
    const fingerprint = await generationApi.sessionFingerprint(token);
    if (task.sessionFingerprint && task.sessionFingerprint !== fingerprint) throw new GenerationConnectionError("SESSION_EXPIRED");
    saveTask({ sessionFingerprint: fingerprint });
    await runGenerationConnection({
      api: generationApi, token, signal: controller.signal, currentToken: getSessionToken,
      getRequest: () => task, saveRequest: saveTask, onSnapshot, onStatus: (text) => patchStatus(threadId, text),
      onContentEvent: recordGenerationReceive,
      loadImages: async () => {
        const images = getMessage(threadId, task.userMessageId)?.images ?? [];
        if (!images.length) return [];
        // Read the committed originals even on the initial request. A failed IndexedDB write
        // must not produce an accepted request that cannot be reconstructed after a reload.
        const stored = await loadChatImages(threadId).catch(() => []);
        return images.map((image) => {
          const record = stored.find((item) => item.id === image.id);
          if (!record?.blob.size) throw new GenerationConnectionError("MISSING_IMAGES");
          const upload = uploads.find((item) => item.id === image.id);
          return { id: image.id, file: upload?.file ?? record.blob, name: image.name };
        });
      },
    });
    flush();
  } catch (error) {
    flush();
    const code = error instanceof GenerationConnectionError || error instanceof GenerationHttpError ? error.code : "";
    let recovered = false;
    if (code === "GENERATION_EXPIRED" && error instanceof GenerationHttpError && token &&
        typeof error.details.answerMessageId === "string") {
      try {
        const answer = await generationApi.findSavedGenerationAnswer(error.details.answerMessageId, token, controller.signal);
        if (answer) {
          const sources = answer.metadata?.generationSources;
          task = { ...task, phase: "finished", status: "completed", original: undefined };
          updateMessage(threadId, messageId, (message) => ({ ...message, generation: task,
            text: answer.content, serverId: answer.id, feedback: answer.feedback, generationNotice: undefined,
            answerDurationMs: undefined,
            sources: Array.isArray(sources) ? (sources as GenerationSource[]).map((source) => ({
              type: source.kind === "image" ? "image" : "url", ...source, sessionFingerprint: task.sessionFingerprint,
            })) : message.sources,
            ...(task.kind === "regenerate" ? { regeneratedAnswer: true, regenerationAttempted: true } : {}),
          }));
          recovered = true;
        }
      } catch { /* Keep the partial answer and explain expiration below. */ }
    }
    if (!recovered) {
      const cancelled = code === "CANCELLED_BEFORE_SUBMIT";
      const finished = cancelled || code === "GENERATION_EXPIRED";
      const notice = cancelled ? STOPPED_TEXT : code === "NO_WIDGET_KEY" ? ERROR_NO_WIDGET_KEY : generationFailureMessage(code);
      task = { ...task, phase: finished ? "finished" : "paused", ...(cancelled ? { status: "cancelled" as const } : {}) };
      const original = task.original;
      updateMessage(threadId, messageId, (message) => original
        ? { ...original, generation: task, regenerationAttempted: !!task.attempted, regenerationError: notice }
        : { ...message, generation: task, generationNotice: notice });
    }
  } finally {
    clearTimeout(flushTimer);
    generationRuntimes.delete(threadId);
    finishStreaming(threadId);
    persistNow();
  }
}

export function stopStreaming(threadId: string): void {
  generationRuntimes.get(threadId)?.cancel();
}

/** Resume the same persisted request, never implicitly create a different generation. */
export function resumeGeneration(threadId: string, messageId: string): void {
  if (hasActiveStream() || getMessage(threadId, messageId)?.generation?.phase !== "paused") return;
  void connectGeneration(threadId, messageId);
}

/** 답변 피드백 (도움이 됐어요 / 안 됐어요). 같은 평가를 다시 누르면 무시합니다. */
export async function submitFeedback(
  threadId: string,
  messageId: string,
  rating: ChatFeedback,
): Promise<boolean> {
  const message = getMessage(threadId, messageId);
  if (!message?.serverId) return false;
  if (state.feedbackBusy[messageId] || hasActiveStream()) return false;
  if (message.feedback === rating) return true;

  setFeedbackBusy(messageId, true);
  try {
    await submitMessageFeedback(message.serverId, rating);
    updateMessage(threadId, messageId, (m) => ({ ...m, feedback: rating }));
    return !!getMessage(threadId, messageId);
  } catch (error) {
    console.error("Failed to submit feedback:", error);
    return false;
  } finally {
    setFeedbackBusy(messageId, false);
  }
}

/** Preserve the original answer in durable local state until the replacement is completed. */
export async function regenerateAnswer(threadId: string, messageId: string): Promise<void> {
  const thread = state.threads.find((item) => item.id === threadId);
  const original = getMessage(threadId, messageId);
  if (!thread || !original?.serverId || original.feedback !== "BAD" ||
      original.regeneratedAnswer || original.regenerationAttempted ||
      state.feedbackBusy[messageId] || hasActiveStream()) return;
  const index = thread.messages.findIndex((message) => message.id === messageId);
  const question = thread.messages.slice(0, index).reverse().find((message) => message.role === "user");
  if (!question) return;
  const { generation: previousGeneration, ...savedOriginal } = original;
  updateMessage(threadId, messageId, () => ({
    ...original,
    generationNotice: undefined,
    regenerationError: undefined,
    answerDurationMs: undefined,
    generation: {
      clientRequestId: uid(), kind: "regenerate", originalAnswerMessageId: original.serverId,
      // Regenerate in the scope of the original request, even after thread migration.
      ...(previousGeneration?.conversationId ? { conversationId: previousGeneration.conversationId } : {}),
      userMessageId: question.id, phase: "active", original: savedOriginal, startedAt: Date.now(),
      sessionFingerprint: previousGeneration?.sessionFingerprint,
    },
  }));
  await connectGeneration(threadId, messageId);
}

/**
 * 답변 피드백 의견 저장 (👍/👎 뒤에 여는 의견 패널).
 * TODO(BE 연결): 의견 전송 API가 없어 지금은 이 브라우저의 대화 기록(localStorage)에만 남긴다.
 */
export function submitFeedbackComment(
  threadId: string,
  messageId: string,
  comment: Omit<ChatFeedbackComment, "submittedAt">,
): void {
  const text = comment.text.trim();
  if (!text && comment.reasons.length === 0) return;
  updateMessage(threadId, messageId, (message) => ({
    ...message,
    feedbackComment: { reasons: comment.reasons, text, submittedAt: Date.now() },
  }));
}

export function deleteThread(threadId: string): void {
  // Let the existing runner deliver an explicit cancel before detaching it.
  // Its request object remains alive even after the visible conversation is removed.
  stopStreaming(threadId);
  const thread = state.threads.find((item) => item.id === threadId);
  updateThreads((threads) => threads.filter((thread) => thread.id !== threadId));
  persistNow();
  if (thread) removeThreadImages(thread);
}

export function renameThread(threadId: string, title: string): void {
  const next = title.trim();
  if (!next) return;
  updateThread(threadId, (thread) => ({ ...thread, title: next }));
}


// Reserve active state synchronously, before the home screen can create a new session.
for (const thread of state.threads) {
  const message = thread.messages.find((item) => item.generation?.phase === "active");
  if (!message) continue;
  state.streaming[thread.id] = { messageId: message.id, statusText: "저장된 답변을 다시 불러오고 있어요" };
  queueMicrotask(() => { void connectGeneration(thread.id, message.id); });
}

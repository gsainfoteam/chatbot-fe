// 위젯 채팅 관련 API 함수

import axios, { AxiosHeaders, type AxiosResponse } from "axios";
import { getSessionToken, saveSessionToken, SESSION_EXPIRY_HEADER, syncSessionExpiry } from "./widgetSession.ts";
import type {
  ChatImageUpload,
  CreateSessionRequest,
  CreateSessionResponse,
  FeedbackRating,
  MessageFeedbackResponse,
  PaginatedWidgetMessagesResponse,
  SendChatRequest,
  SendChatResponse,
  SuggestedQuestionResponse,
  WidgetMessageResponse,
} from "./types";
import {
  consumeWidgetStream,
  parseHistoryMetadata,
  type AgentStep,
  type RawResource,
} from "./widgetStreamEvents.ts";

const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || "/api";

// 배포 모드 대신 실제 연결된 API로 staging 테스트 기능을 구분한다.
export const isStagingWidgetApi = (() => {
  try {
    return new URL(API_BASE_URL).origin === "https://api.stg.chatbot.gistory.me";
  } catch {
    return false;
  }
})();

// 위젯용 axios 인스턴스 (세션 토큰을 헤더에 추가)
const widgetApiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000,
});

function syncAxiosSession(response: AxiosResponse) {
  const authorization = response.config.headers.Authorization;
  if (typeof authorization === "string" && authorization.startsWith("Bearer ")) {
    const expiry = response.headers instanceof AxiosHeaders
      ? response.headers.get(SESSION_EXPIRY_HEADER)
      : response.headers[SESSION_EXPIRY_HEADER.toLowerCase()];
    syncSessionExpiry(authorization.slice(7), response.status, expiry);
  }
  return response;
}

widgetApiClient.interceptors.response.use(syncAxiosSession, (error) => {
  if (axios.isAxiosError(error) && error.response) syncAxiosSession(error.response);
  return Promise.reject(error);
});

// Pin history pagination and feedback to the token selected by the caller.
function authHeaders(token: string | null) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const RESOURCE_CENTER_BASE = import.meta.env?.VITE_RESOURCE_CENTER_URL?.replace(
  /\/$/,
  "",
);

export function mapResources(
  rawResources: RawResource[],
): NonNullable<SendChatResponse["sources"]> {
  return rawResources.map((resource) => ({
    type: resource.url.toLowerCase().endsWith(".png") ? "image" : "url",
    title: resource.path,
    // 서버가 인코딩한 경로를 재인코딩하거나 확장자를 덧붙이지 않는다.
    url: RESOURCE_CENTER_BASE
      ? `${RESOURCE_CENTER_BASE}/resource/${resource.url}`
      : "",
    ...(!RESOURCE_CENTER_BASE ? { resourcePath: resource.url } : {}),
  }));
}

export function mapWidgetHistory(message: WidgetMessageResponse) {
  const metadata = parseHistoryMetadata(message.metadata);
  return {
    id: message.id,
    serverId: message.id,
    role: message.role,
    text: message.content,
    ...(metadata.imageCount > 0 ? { imageCount: metadata.imageCount } : {}),
    feedback: message.feedback,
    status: "completed" as const,
    steps: metadata.steps,
    sources: mapResources(metadata.resources),
    externalSources: metadata.externalSources,
    webSources: metadata.webSources,
    regeneratedAnswer: !!metadata.regeneratedFromMessageId,
    regeneratedFromMessageId: metadata.regeneratedFromMessageId,
  };
}

export async function openWidgetResource(path: string): Promise<string> {
  const response = await widgetApiClient.get<Blob>(
    `/v1/widget/messages/resources/${path}`,
    { headers: authHeaders(getSessionToken()), responseType: "blob" },
  );
  return URL.createObjectURL(response.data);
}

export interface WidgetChatStreamOptions {
  token?: string;
  signal?: AbortSignal; // 중지 시 사용할 AbortSignal (중지 버튼 등)
  onStep?: (step: AgentStep) => void; // 에이전트 진행 단계 (같은 id로 상태가 갱신되어 다시 옴)
  images?: ChatImageUpload[]; // BAD 재생성 시 원래 첨부 이미지 재전송용
}

function buildMultipartChatBody(
  payload: Record<string, unknown>,
  images: ChatImageUpload[],
): FormData {
  const formData = new FormData();
  formData.append("payload", JSON.stringify(payload));
  for (const image of images) {
    formData.append(`image_${image.id}`, image.file, image.name?.trim() || `${image.id}.jpg`);
  }
  return formData;
}

/**
 * 위젯 SSE 채팅 스트림 공통 처리
 * @param path API 경로 (API_BASE_URL 기준 상대 경로)
 * @param body 요청 본문 (FormData면 multipart, 일반 객체면 JSON, undefined면 본문 없음)
 * @param onChunk 스트림 청크를 받을 때마다 호출되는 콜백 (텍스트, 완료 여부)
 * @param onComplete 전체 응답이 완료되었을 때 호출되는 콜백 (최종 응답)
 * @param options.signal 중지 시 사용할 AbortSignal (중지 버튼 등)
 * @param options.onStep 진행 단계(step 이벤트)를 받을 때마다 호출되는 콜백
 */
async function streamWidgetChatResponse(
  path: string,
  body: unknown,
  onChunk?: (text: string, isComplete: boolean) => void,
  onComplete?: (response: SendChatResponse) => void,
  options?: WidgetChatStreamOptions,
): Promise<void> {
  const sessionToken = options?.token ?? getSessionToken();
  const isMultipart = body instanceof FormData;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      Accept: "text/event-stream",
      // FormData는 브라우저가 boundary 포함 Content-Type을 자동 설정해야 한다.
      // 본문 없이 Content-Type: application/json을 보내면 Fastify가 400을 반환한다.
      ...(!isMultipart && body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
      ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
    },
    ...(body !== undefined
      ? { body: isMultipart ? body : JSON.stringify(body) }
      : {}),
    signal: options?.signal,
  });

  syncSessionExpiry(sessionToken, response.status, response.headers.get(SESSION_EXPIRY_HEADER));

  let fullText = "";
  let resources: SendChatResponse["sources"] = [];
  let externalSources: SendChatResponse["externalSources"] = [];
  let webSources: SendChatResponse["webSources"] = [];
  let userMessageId: string | null | undefined;
  let answerMessageId: string | undefined;
  let imageSummary: string | null | undefined;
  await consumeWidgetStream(
    response,
    (event) => {
      switch (event.type) {
        case "done":
          onComplete?.({
            answer: fullText,
            sources: resources,
            externalSources,
            webSources,
            userMessageId,
            answerMessageId,
            imageSummary,
          });
          break;
        case "content":
          fullText += event.content;
          onChunk?.(fullText, false);
          break;
        case "step":
          options?.onStep?.(event.step);
          break;
        case "resources":
          resources = mapResources(event.resources);
          break;
        case "sources":
          externalSources = event.sources;
          break;
        case "web_sources":
          webSources = event.sources;
          break;
        case "message_metadata":
          userMessageId = event.metadata.userMessageId;
          answerMessageId = event.metadata.answerMessageId;
          imageSummary = event.metadata.imageSummary;
          break;
      }
    },
    options?.signal,
  );
}

/**
 * 채팅 메시지 전송 (스트리밍)
 * POST /api/v1/widget/messages/chat/stream
 * 이미지가 없으면 JSON, 있으면 multipart/form-data(payload + image_<UUID>)로 전송한다.
 */
export async function sendWidgetChatMessage(
  request: SendChatRequest,
  onChunk?: (text: string, isComplete: boolean) => void,
  onComplete?: (response: SendChatResponse) => void,
  options?: WidgetChatStreamOptions,
): Promise<void> {
  const images = request.images ?? [];
  const body =
    images.length > 0
      ? buildMultipartChatBody(
          {
            ...(request.question.trim()
              ? { question: request.question.trim() }
              : {}),
            images: images.map((image) => ({ id: image.id })),
          },
          images,
        )
      : { question: request.question };

  return streamWidgetChatResponse(
    "/v1/widget/messages/chat/stream",
    body,
    onChunk,
    onComplete,
    options,
  );
}

/**
 * BAD 피드백 답변 1회 재생성 (스트리밍)
 * POST /api/v1/widget/messages/:messageId/regenerate/stream
 * 원본 질문에 이미지가 있었다면 같은 UUID로 multipart 전송한다(question 생략).
 */
export async function regenerateWidgetAnswer(
  messageId: string,
  onChunk?: (text: string, isComplete: boolean) => void,
  onComplete?: (response: SendChatResponse) => void,
  options?: WidgetChatStreamOptions,
): Promise<void> {
  const images = options?.images ?? [];
  const body =
    images.length > 0
      ? buildMultipartChatBody(
          {
            images: images.map((image) => ({ id: image.id })),
          },
          images,
        )
      : undefined;

  return streamWidgetChatResponse(
    `/v1/widget/messages/${encodeURIComponent(messageId)}/regenerate/stream`,
    body,
    onChunk,
    onComplete,
    options,
  );
}

/**
 * assistant 답변 피드백 등록/변경 (문제 해결 여부)
 * PUT /api/v1/widget/messages/:messageId/feedback
 */
export async function submitMessageFeedback(
  messageId: string,
  rating: FeedbackRating,
  token: string,
): Promise<MessageFeedbackResponse> {
  const response = await widgetApiClient.put<MessageFeedbackResponse>(
    `/v1/widget/messages/${encodeURIComponent(messageId)}/feedback`,
    { rating },
    { headers: authHeaders(token) },
  );
  return response.data;
}

/** 세션 전체를 최신순으로 읽는다. 페이지는 nextCursor로만 이어간다. */
export async function fetchWidgetHistory(token: string): Promise<WidgetMessageResponse[]> {
  const messages: WidgetMessageResponse[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    const { data } = await widgetApiClient.get<PaginatedWidgetMessagesResponse>(
      "/v1/widget/messages",
      { headers: authHeaders(token), params: { limit: 20, ...(cursor ? { cursor } : {}) } },
    );
    messages.push(...data.messages);
    cursor = data.nextCursor ?? undefined;
    if (cursor && seen.has(cursor)) throw new Error("Repeated history cursor");
    if (cursor) seen.add(cursor);
  } while (cursor);
  return messages;
}

/**
 * 가장 최근에 저장된 assistant 메시지 조회
 * GET /api/v1/widget/messages?limit=1
 * 스트리밍 응답에는 메시지 ID가 포함되지 않으므로,
 * 스트림 완료 직후 이 API로 서버 메시지 ID를 얻어 피드백/재생성에 사용한다.
 */
export async function fetchLatestAssistantMessage(): Promise<WidgetMessageResponse | null> {
  const response = await widgetApiClient.get<PaginatedWidgetMessagesResponse>(
    "/v1/widget/messages",
    { headers: authHeaders(getSessionToken()), params: { limit: 1 } }
  );
  const latest = response.data.messages?.[0];
  return latest && latest.role === "assistant" ? latest : null;
}

/**
 * 추천 질문 목록. generationSource ADMIN 최대 2개 다음 AI 최대 2개.
 * 부족하면 4개 미만이거나 빈 배열이다. source는 출처 문자열이다.
 * GET /api/v1/widget/suggested-questions
 */
export async function fetchSuggestedQuestions(): Promise<SuggestedQuestionResponse[]> {
  const response = await widgetApiClient.get<SuggestedQuestionResponse[]>(
    "/v1/widget/suggested-questions",
    { headers: authHeaders(getSessionToken()) }
  );
  return Array.isArray(response.data) ? response.data : [];
}

/**
 * 세션 발급
 * POST /api/v1/widget/auth/session
 */
export async function createWidgetSession(
  request: CreateSessionRequest,
  signal?: AbortSignal,
): Promise<CreateSessionResponse> {
  const response = await widgetApiClient.post<CreateSessionResponse>(
    "/v1/widget/auth/session",
    request,
    { signal },
  );
  return response.data;
}

const pendingSessions = new Map<string, Promise<string>>();

export async function ensureSession(widgetKey: string | null | undefined, pageUrl: string): Promise<string> {
  const current = getSessionToken();
  if (current) return current;
  if (!widgetKey || !pageUrl.trim()) throw new Error("자료를 조회할 수 있는 세션이 만료되었어요.");

  const pending = pendingSessions.get(widgetKey);
  if (pending) return pending;
  const issue = async () => {
    const existing = getSessionToken();
    if (existing) return existing;
    const session = await createWidgetSession({ widgetKey, pageUrl });
    // Another tab may already have obtained a valid session.
    const newer = getSessionToken();
    if (newer) return newer;
    saveSessionToken(session.sessionToken, session.expiresIn);
    return session.sessionToken;
  };

  const locks = globalThis.navigator?.locks;
  const request = Promise.resolve(
    locks ? locks.request(`widget-session:${widgetKey}`, issue) : issue(),
  ).finally(() => pendingSessions.delete(widgetKey));
  pendingSessions.set(widgetKey, request);
  return request;
}

/**
 * 429 Rate Limit 에러 여부
 */
export function isRateLimitError(error: unknown): boolean {
  return (
    error instanceof Error &&
    "status" in error &&
    (error as Error & { status?: number }).status === 429
  );
}

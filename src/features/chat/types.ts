import type { GenerationRequest, GenerationStatus, GenerationStep } from "../../api/generationProtocol";

// 홈(채팅 앱) 도메인 타입

export type ChatRole = "user" | "assistant";

export interface ChatSource {
  type: "url" | "image";
  url: string;
  title?: string;
  kind?: "document" | "notice" | "web" | "image";
  sessionFingerprint?: string;
}

export type ChatFeedback = "GOOD" | "BAD";

export interface ChatFeedbackComment {
  /** 👎일 때 고른 이유 (FEEDBACK_REASONS 라벨) */
  reasons: string[];
  text: string;
  submittedAt: number;
}

/** 이미지 원본은 IndexedDB에, ID·이름은 대화 기록에 저장합니다. URL·상태는 메모리 전용입니다. */
export interface ChatMessageImage {
  id: string;
  name: string;
  previewUrl?: string;
  storageStatus?: "loading" | "saving" | "saved" | "missing" | "error";
}

export interface ThreadMessage {
  id: string;
  role: ChatRole;
  text: string;
  createdAt: number;
  /** 사용자가 보낸 첨부 이미지. 새로고침하면 IndexedDB에서 미리보기를 복원합니다. */
  images?: ChatMessageImage[];
  /** RAG 응답 출처 (assistant 전용) */
  sources?: ChatSource[];
  /** 백엔드에 저장된 메시지 ID — 피드백 API 호출용 */
  serverId?: string;
  feedback?: ChatFeedback | null;
  /** 서버가 답변당 한 번만 허용하는 재생성 요청을 보냈는지 기록합니다. */
  regenerationAttempted?: boolean;
  regeneratedAnswer?: boolean;
  /** 재생성 실패·중지 시 원래 답변을 유지하며 표시하는 안내. */
  regenerationError?: string;
  /** 👍/👎 뒤 의견 패널에서 남긴 의견 (서버 전송 API가 없어 로컬에만 저장) */
  feedbackComment?: ChatFeedbackComment;
  /** 후속 질문 제안. 백엔드가 제공할 때만 채워지며 없으면 칩을 렌더하지 않습니다. */
  followUps?: string[];
  /** 전송/응답 실패 안내 메시지 (피드백·출처 없음) */
  error?: boolean;
  generation?: LocalGeneration;
  generationNotice?: string;
  generationSteps?: GenerationStep[];
  /** Completed answer duration, persisted with the answer (also backed up on regeneration). */
  answerDurationMs?: number;
}

export interface ChatThread {
  id: string;
  /** Server context scope, persisted across reloads. */
  conversationId?: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ThreadMessage[];
}

/** 답변 생성 중 상태 (스레드별, 저장하지 않음) */
export interface StreamingState {
  messageId: string;
  /** 입력창 아래·메시지 자리 안내 문구 */
  statusText: string;
}

/** Persisted before POST. The session fingerprint binds recovery without storing another token. */
export interface LocalGeneration extends GenerationRequest {
  /** Local submission time; retained across reconnects, reset for regeneration. */
  startedAt?: number;
  generationId?: string;
  userMessageId: string;
  sessionFingerprint?: string;
  phase: "active" | "paused" | "finished";
  status?: GenerationStatus;
  attempted?: boolean;
  cancelRequested?: boolean;
  original?: Omit<ThreadMessage, "generation">;
}

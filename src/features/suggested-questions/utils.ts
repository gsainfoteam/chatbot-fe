import type {
  AdminSuggestedQuestion,
  CreateSuggestedQuestion,
  UpdateSuggestedQuestion,
} from "./types";

export type ReviewAction = "save" | "approve" | "reject" | "pending";
export interface QuestionFormValues {
  question: string;
  prompt: string;
  expiryMode: "unselected" | "date" | "none";
  expiresAt: string;
}
export const STATUS_LABELS = {
  PENDING: "검수 대기",
  APPROVED: "승인",
  REJECTED: "거절",
} as const;

export function localDateTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
export function initialQuestionForm(
  item?: AdminSuggestedQuestion,
): QuestionFormValues {
  return {
    question: item?.question ?? "",
    prompt: item?.prompt ?? "",
    expiryMode: item?.expiresAt
      ? "date"
      : item && item.status !== "PENDING"
        ? "none"
        : "unselected",
    expiresAt: item?.expiresAt ? localDateTime(item.expiresAt) : "",
  };
}
function expiryValue(form: QuestionFormValues, now: number): string | null {
  if (form.expiryMode === "none") return null;
  if (form.expiryMode !== "date" || !form.expiresAt)
    throw new Error("노출 종료 일시를 입력하거나 무기한을 선택해주세요.");
  const date = new Date(form.expiresAt);
  if (!Number.isFinite(date.getTime()) || date.getTime() <= now)
    throw new Error("노출 종료 일시는 현재보다 이후여야 합니다.");
  return date.toISOString();
}
function textValues(form: QuestionFormValues) {
  const question = form.question.trim();
  const prompt = form.prompt.trim();
  if (!question || question.length > 100)
    throw new Error("질문은 앞뒤 공백을 제외한 1~100자로 입력해주세요.");
  if (prompt.length > 4000)
    throw new Error("답변 요청문은 4,000자 이내로 입력해주세요.");
  return { question, prompt };
}
export function createQuestionPayload(
  form: QuestionFormValues,
  now = Date.now(),
): CreateSuggestedQuestion {
  const { question, prompt } = textValues(form);
  return {
    question,
    ...(prompt ? { prompt } : {}),
    expiresAt: expiryValue(form, now),
  };
}
export function updateQuestionPayload(
  form: QuestionFormValues,
  original: AdminSuggestedQuestion,
  action: ReviewAction,
  now = Date.now(),
): UpdateSuggestedQuestion {
  const { question, prompt } = textValues(form);
  const initial = initialQuestionForm(original);
  const payload: UpdateSuggestedQuestion = {};
  if (question !== original.question) payload.question = question;
  if (prompt !== (original.prompt ?? "")) payload.prompt = prompt || null;
  if (action !== "save")
    payload.status = {
      approve: "APPROVED",
      reject: "REJECTED",
      pending: "PENDING",
    }[action] as UpdateSuggestedQuestion["status"];
  // 기한을 바꾸지 않는 수정은 expiresAt을 보내지 않아 만료된 질문도 편집할 수 있습니다.
  const expiryChanged =
    form.expiryMode !== initial.expiryMode ||
    (form.expiryMode === "date" && form.expiresAt !== initial.expiresAt);
  if (action === "approve" || expiryChanged)
    payload.expiresAt = expiryValue(form, now);
  if (!Object.keys(payload).length) throw new Error("변경된 내용이 없습니다.");
  return payload;
}
export function safeNoticeUrl(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
export function displayDate(value: string | null): string {
  if (!value) return "무기한";
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString("ko-KR")
    : "일시 확인 불가";
}

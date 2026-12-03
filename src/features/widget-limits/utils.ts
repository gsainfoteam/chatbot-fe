import type { QuestionLimit } from "@/api/types";
export type { QuestionLimit } from "@/api/types";

export const WINDOW_UNITS = {
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: 86400,
} as const;
export type WindowUnit = keyof typeof WINDOW_UNITS;

export function parseQuestionLimit(
  questions: string,
  window: string,
  unit: WindowUnit,
): QuestionLimit {
  const maxQuestions = Number(questions);
  const windowSeconds = Number(window) * WINDOW_UNITS[unit];
  if (
    !questions.trim() ||
    !Number.isInteger(maxQuestions) ||
    maxQuestions < 1 ||
    maxQuestions > 10000
  ) {
    throw new Error("질문 수는 1~10,000 사이의 정수로 입력해주세요.");
  }
  if (
    !window.trim() ||
    !Number.isInteger(Number(window)) ||
    !Number.isInteger(windowSeconds) ||
    windowSeconds < 60 ||
    windowSeconds > 2592000
  ) {
    throw new Error(
      "집계 기간은 정수로 입력해주세요. 1분 이상, 30일 이하여야 합니다.",
    );
  }
  return { maxQuestions, windowSeconds };
}

export function windowInput(seconds: number): {
  value: string;
  unit: WindowUnit;
} {
  for (const unit of ["days", "hours", "minutes", "seconds"] as const) {
    if (seconds % WINDOW_UNITS[unit] === 0)
      return { value: String(seconds / WINDOW_UNITS[unit]), unit };
  }
  return { value: String(seconds), unit: "seconds" };
}

export function formatQuestionLimit(limit: QuestionLimit | null): string {
  if (!limit) return "제한 없음";
  const window = windowInput(limit.windowSeconds);
  const label = { seconds: "초", minutes: "분", hours: "시간", days: "일" }[
    window.unit
  ];
  return `사용자당 최근 ${window.value}${label} 동안 ${limit.maxQuestions.toLocaleString()}개`;
}

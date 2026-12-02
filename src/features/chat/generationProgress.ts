import type { GenerationStep } from "../../api/generationProtocol";

export const ANSWER_PREPARING = "답변 준비 중";

/** Follow actual SSE tool activity, including repeated searches. Never advance on a timer. */
export function generationProgressText(steps: Pick<GenerationStep, "kind" | "status" | "label">[] = []): string {
  const runningTool = [...steps].reverse().find((step) => step.kind !== "research" && step.status === "running");
  if (runningTool?.kind === "search_documents") return "파일 찾는 중";
  // Notices, web searches and future tools keep the server's more specific wording.
  if (runningTool) return runningTool.label.trim() || "자료를 찾는 중";
  return steps.length > 0 ? "조금 더 생각 중" : ANSWER_PREPARING;
}

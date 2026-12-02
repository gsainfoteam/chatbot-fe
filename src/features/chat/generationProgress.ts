import type { GenerationStep } from "../../api/generationProtocol";

export const ANSWER_PREPARING = "답변을 준비하고 있어요";

function toolProgressText(kind: string): string {
  switch (kind) {
    case "search_documents": return "문서를 찾고 있어요";
    case "search_notices": return "관련 공지를 찾고 있어요";
    case "get_notice": return "공지 내용을 확인하고 있어요";
    case "search_web": return "웹에서 자료를 찾고 있어요";
    default: return "필요한 정보를 확인하고 있어요";
  }
}

/** Follow actual SSE tool activity, including repeated searches. Never advance on a timer. */
export function generationProgressText(steps: Pick<GenerationStep, "kind" | "status">[] = []): string {
  // Detailed labels/thoughts belong only to the step list, never the header.
  const runningKinds = new Set(steps.filter((step) => step.kind !== "research" && step.status === "running").map((step) => step.kind));
  if (runningKinds.size > 1) return "자료를 살펴보고 있어요";
  for (const kind of runningKinds) return toolProgressText(kind);

  const research = steps.find((step) => step.kind === "research");
  if (research?.status === "done" || research?.status === "completed") return "답변을 정리하고 있어요";
  return steps.length > 0 ? "조금 더 생각하고 있어요" : ANSWER_PREPARING;
}

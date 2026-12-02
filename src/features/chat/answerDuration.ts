import type { GenerationSnapshot } from "../../api/generationProtocol";

/** Recovered answers use server timestamps so time spent away is not counted. */
export function completedAnswerDuration(
  snapshot: GenerationSnapshot,
  startedAt: number | undefined,
  receivedAt: number,
): number | undefined {
  if (snapshot.status !== "completed") return undefined;
  const serverStart = Date.parse(snapshot.createdAt);
  const serverEnd = snapshot.finishedAt ? Date.parse(snapshot.finishedAt) : NaN;
  if (Number.isFinite(serverStart) && Number.isFinite(serverEnd) && serverEnd >= serverStart) {
    return serverEnd - serverStart;
  }
  // Live SSE completion has no finishedAt. Include upload, queueing and streaming.
  if (startedAt !== undefined && Number.isFinite(startedAt) && Number.isFinite(receivedAt) && receivedAt >= startedAt) {
    return receivedAt - startedAt;
  }
  return undefined;
}

export function formatAnswerDuration(durationMs?: number): string | undefined {
  if (durationMs === undefined || !Number.isFinite(durationMs) || durationMs < 0) return undefined;
  if (durationMs < 1000) return "1초 미만";
  const seconds = Math.floor(durationMs / 1000);
  if (seconds < 60) return `${seconds}초`;
  const remainder = seconds % 60;
  return `${Math.floor(seconds / 60)}분${remainder ? ` ${remainder}초` : ""}`;
}

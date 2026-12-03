/** Opt-in, local-only timing diagnostics. Never records tokens, questions or answer text. */
interface Sample {
  generationId: string;
  lastEventId: number;
  events: number;
  firstReceivedAt: number;
  lastReceivedAt: number;
  maxReceiveGapMs: number;
  stateAppliedAt?: number;
  committedAt?: number;
  nextFrameAt?: number;
}
const receiving = new Map<string, Sample>();
const awaitingCommit = new Map<string, Sample>();
const samples: Sample[] = [];
const lastReceived = new Map<string, number>();
function enabled(): boolean {
  try { return sessionStorage.getItem("gist-chatbot:stream-timing") === "1"; }
  catch { return false; }
}
export function recordGenerationReceive(generationId: string, lastEventId: number): void {
  if (!enabled()) return;
  const now = performance.now();
  const previous = lastReceived.get(generationId);
  // Bound diagnostics even if the tab is kept open for many conversations.
  if (lastReceived.size >= 100 && !lastReceived.has(generationId)) {
    const oldest = lastReceived.keys().next().value!;
    lastReceived.delete(oldest); receiving.delete(oldest); awaitingCommit.delete(oldest);
  }
  lastReceived.set(generationId, now);
  const sample = receiving.get(generationId) ?? { generationId, lastEventId, events: 0,
    firstReceivedAt: now, lastReceivedAt: now, maxReceiveGapMs: 0 };
  sample.lastEventId = lastEventId;
  sample.events++;
  sample.lastReceivedAt = now;
  sample.maxReceiveGapMs = Math.max(sample.maxReceiveGapMs, previous === undefined ? 0 : now - previous);
  receiving.set(generationId, sample);
}
export function recordGenerationApply(generationId: string): void {
  const sample = receiving.get(generationId);
  if (!sample) return;
  receiving.delete(generationId);
  sample.stateAppliedAt = performance.now();
  awaitingCommit.set(generationId, sample);
  samples.push(sample);
  if (samples.length > 200) samples.shift();
}
/** React DOM commit and its next animation frame are separate from network delivery. */
export function recordGenerationCommit(generationId?: string): void {
  if (!generationId) return;
  const sample = awaitingCommit.get(generationId);
  if (!sample) return;
  awaitingCommit.delete(generationId);
  sample.committedAt = performance.now();
  requestAnimationFrame(() => { sample.nextFrameAt = performance.now(); });
}
export function readGenerationTiming() {
  return samples.map((sample) => ({ ...sample,
    receiveToStateMs: sample.stateAppliedAt === undefined ? null : sample.stateAppliedAt - sample.firstReceivedAt,
    receiveToCommitMs: sample.committedAt === undefined ? null : sample.committedAt - sample.firstReceivedAt,
    receiveToNextFrameMs: sample.nextFrameAt === undefined ? null : sample.nextFrameAt - sample.firstReceivedAt,
  }));
}
// Available from DevTools in production builds without exposing application state.
if (typeof window !== "undefined") {
  Object.defineProperty(window, "gistChatStreamTiming", { value: readGenerationTiming, configurable: true });
}

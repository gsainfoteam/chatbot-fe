import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { hasActiveStream, regenerateAnswer, submitFeedback, useChatStore } from "../chatStore";
import type { ChatFeedback, ChatThread, ThreadMessage } from "../types";
import AnswerReportLink from "./AnswerReportLink";

interface FeedbackBarProps {
  thread: ChatThread;
  message: ThreadMessage;
  disabled?: boolean;
}

const COPIED_DURATION_MS = 1500;
const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";
const iconButtonClass = cn(
  "flex size-8 shrink-0 items-center justify-center rounded-chat-md text-chat-sidebar-muted transition-colors hover:bg-chat-hover disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent pointer-coarse:size-9",
  FOCUS_RING,
);
const confirmationButtonClass = cn(
  "flex min-h-8 min-w-14 items-center justify-center rounded-chat-md border border-chat-border bg-chat-surface px-3 text-xs font-medium text-chat-ink-2 transition-colors hover:bg-chat-hover disabled:cursor-not-allowed disabled:opacity-40 pointer-coarse:min-h-10",
  FOCUS_RING,
);

/** Copy and feedback stay together; regeneration needs a successful BAD rating and explicit confirmation. */
export default function FeedbackBar({ thread, message, disabled = false }: FeedbackBarProps) {
  const { feedbackBusy, streaming } = useChatStore();
  const [copied, setCopied] = useState(false);
  const [accepted, setAccepted] = useState<ChatFeedback | null>(null);
  const [askRegeneration, setAskRegeneration] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  const busy = hasActiveStream(streaming);
  const isDisabled = !message.serverId || !!feedbackBusy[message.id] || submitting || busy || disabled;
  const canRegenerate = !message.regeneratedAnswer && !message.regenerationAttempted;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), COPIED_DURATION_MS);
    } catch {
      setError("답변을 복사하지 못했어요. 다시 시도해 주세요.");
    }
  };

  const handleFeedback = async (rating: ChatFeedback) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setAccepted(null);
    setAskRegeneration(false);
    setError(null);
    const saved = await submitFeedback(thread.id, message.id, rating);
    submittingRef.current = false;
    setSubmitting(false);
    if (!saved) {
      setError("피드백을 접수하지 못했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }
    setAccepted(rating);
    setAskRegeneration(rating === "BAD" && canRegenerate);
  };

  const thumbClass = (rating: ChatFeedback) => cn(
    iconButtonClass,
    message.feedback === rating && "bg-chat-brand-50 text-chat-brand",
  );

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div role="group" aria-label="답변 작업" className="flex items-center gap-0.5 pl-1">
        <button type="button" aria-label={copied ? "복사됨" : "답변 복사"} onClick={() => void handleCopy()} className={iconButtonClass}>
          {copied ? <Check className="size-[17px]" aria-hidden="true" /> : <Copy className="size-[17px]" aria-hidden="true" />}
        </button>
        <span aria-hidden="true" className="mx-1 h-3 border-l border-chat-border" />
        <button type="button" aria-label="도움이 됐어요" aria-pressed={message.feedback === "GOOD"} disabled={isDisabled} onClick={() => void handleFeedback("GOOD")} className={thumbClass("GOOD")}>
          <img src="/chat-icons/thumb-up.svg" alt="" className="scale-80" />
        </button>
        <button type="button" aria-label="도움이 안 됐어요" aria-pressed={message.feedback === "BAD"} aria-expanded={askRegeneration && canRegenerate} disabled={isDisabled} onClick={() => void handleFeedback("BAD")} className={thumbClass("BAD")}>
          <img src="/chat-icons/thumb-down.svg" alt="" className="scale-80" />
        </button>
        <AnswerReportLink className="ml-0.5" />
      </div>

      {accepted && (
        <div className="flex flex-col gap-2 rounded-2xl border border-chat-border bg-chat-surface p-3 text-xs leading-5 text-chat-muted sm:p-4">
          <p role="status">피드백이 접수되었습니다.</p>
          {askRegeneration && canRegenerate && (
            <div role="group" aria-label="답변 재생성 확인" className="flex flex-col gap-3">
              <p>답변을 다시 생성해볼까요?</p>
              <div className="flex items-center justify-end gap-2">
                <button type="button" disabled={busy} onClick={() => void regenerateAnswer(thread.id, message.id)} className={confirmationButtonClass}>네</button>
                <button type="button" onClick={() => setAskRegeneration(false)} className={confirmationButtonClass}>아니요</button>
              </div>
            </div>
          )}
        </div>
      )}
      {error && <p role="alert" className="px-1 text-xs leading-5 text-destructive">{error}</p>}
      {message.regenerationError && <p role="status" className="px-1 text-xs leading-5 text-chat-muted">{message.regenerationError}</p>}
    </div>
  );
}

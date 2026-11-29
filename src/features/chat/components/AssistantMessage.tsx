import { Streamdown } from "streamdown";
import { code } from "@streamdown/code";
import { hasActiveStream, sendMessage, STOPPED_SUFFIX, STOPPED_TEXT, useChatStore } from "../chatStore";
import type { ChatThread, ThreadMessage } from "../types";
import SourceCards from "./SourceCards";
import { isZiggleSource, sourceTitle } from "../sourceUtils";
import FeedbackBar from "./FeedbackBar";
import FollowUpChips from "./FollowUpChips";

interface AssistantMessageProps {
  thread: ChatThread;
  message: ThreadMessage;
  isStreaming: boolean;
  statusText: string;
  feedbackBusy: boolean;
}

/** 웹 채팅 v2: 답변 카드 안에 본문·출처, 카드 밖에 피드백을 배치합니다. */
export default function AssistantMessage({ thread, message, isStreaming, statusText, feedbackBusy }: AssistantMessageProps) {
  const { streaming } = useChatStore();
  const sources = message.sources ?? [];
  const stopped = message.text === STOPPED_TEXT || message.text.endsWith(STOPPED_SUFFIX);
  const text = stopped
    ? message.text === STOPPED_TEXT ? "" : message.text.slice(0, -STOPPED_SUFFIX.length)
    : message.text;
  const isComplete = !isStreaming && !message.error && !stopped;
  const showSources = sources.length > 0 && !isStreaming;
  const notice = sources.find(isZiggleSource);

  return (
    <div className="flex w-fit max-w-[90%] min-w-0 flex-col gap-1 self-start sm:max-w-[85%]">
      <article aria-label="챗봇 답변" aria-busy={isStreaming} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-chat-border bg-chat-surface px-3 py-2 text-chat-ink-2 sm:px-4 sm:py-3">
        {showSources && (
          <details className="group text-sm leading-[21px]">
            <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-chat-sm text-chat-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand [&::-webkit-details-marker]:hidden">
              <img src="/chat-icons/done.svg" alt="" className="shrink-0" />
              자료 {sources.length}개를 모았어요
              <img src="/chat-icons/chevron-down.svg" alt="" className="shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <ul className="mt-3 flex flex-col gap-3 border-l-2 border-chat-sidebar-border pl-2">
              {sources.map((source, index) => (
                <li key={`${source.url}-${index}`} className="flex items-start gap-2">
                  <img src="/chat-icons/done.svg" alt="" className="mt-0.5 shrink-0" />
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="min-w-0 wrap-anywhere underline-offset-4 hover:underline focus-visible:outline-chat-brand">
                    {sourceTitle(source)}<span className="sr-only"> (새 탭에서 열림)</span>
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}

        {!text && isStreaming ? (
          <div role="status" className="flex items-center gap-1.5 text-sm leading-[21px] text-chat-sidebar-muted">
            <span className="loading-text-shimmer">{statusText || "답변을 준비하고 있어요"}</span>
            <span aria-hidden="true" className="flex items-center gap-1 text-chat-subtle">
              <span className="thinking-dot" /><span className="thinking-dot" /><span className="thinking-dot" />
            </span>
          </div>
        ) : message.error ? (
          <p role="alert" className="text-sm leading-[21px] break-words text-chat-sidebar-muted">{text}</p>
        ) : text ? (
          <Streamdown
            plugins={{ code }}
            isAnimating={isStreaming}
            className="min-w-0 space-y-3 text-sm leading-relaxed wrap-anywhere sm:text-base [&_li]:py-0 [&_a]:text-chat-brand-text [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-bold [&_pre]:text-[13px] [&_table]:text-sm"
          >
            {text}
          </Streamdown>
        ) : null}

        {stopped && <p role="status" className="pt-2 text-xs leading-[18px] text-chat-sidebar-muted">응답이 중지되었습니다.</p>}

        {showSources && (
          <>
            <div className="flex flex-wrap items-center gap-1.5 text-sm leading-[21px] text-chat-sidebar-muted">
              <p className="break-keep">정확한 일정과 신청 조건은 공지 원문을 확인해 주세요.</p>
              {notice && (
                <a href={notice.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-chat-hover px-1.5 py-0.5 text-xs leading-[18px] text-chat-muted hover:underline focus-visible:outline-chat-brand">
                  <img src="/chat-icons/ziggle.svg" alt="" />Ziggle<span className="sr-only"> (새 탭에서 열림)</span>
                </a>
              )}
            </div>
            <SourceCards sources={sources} />
          </>
        )}
      </article>

      {!!message.serverId && isComplete && <FeedbackBar thread={thread} message={message} disabled={feedbackBusy} />}
      {isComplete && <FollowUpChips questions={message.followUps} onPick={(question) => sendMessage(thread.id, question)} disabled={hasActiveStream(streaming)} />}
    </div>
  );
}

import { useMemo, type ComponentProps, type ReactNode } from "react";
import { Streamdown, type Components } from "streamdown";
import { code } from "@streamdown/code";
import { hasActiveStream, sendMessage, STOPPED_SUFFIX, STOPPED_TEXT, useChatStore } from "../chatStore";
import type { ChatThread, ThreadMessage } from "../types";
import SourceCards from "./SourceCards";
import SourceIcon from "./SourceIcon";
import { CITATION_TITLE, prepareAnswerCitations } from "../answerCitations";
import FeedbackBar from "./FeedbackBar";
import AnswerReportLink from "./AnswerReportLink";
import FollowUpChips from "./FollowUpChips";

interface AssistantMessageProps {
  thread: ChatThread;
  message: ThreadMessage;
  isStreaming: boolean;
  statusText: string;
  feedbackBusy: boolean;
}

/** Only links annotated by the full-answer citation parser become inline badges. */
function AnswerLink(props: ComponentProps<"a"> | Record<string, unknown>) {
  const href = typeof props.href === "string" ? props.href : undefined;
  const title = typeof props.title === "string" ? props.title : undefined;
  const children = props.children as ReactNode;
  if (title === CITATION_TITLE) {
    const icon = children === "Ziggle" ? "ziggle" : children === "문서" || children === "이미지" ? "link" : "globe";
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        data-source-citation=""
        className="mx-0.5 inline-flex max-w-full items-center gap-1 rounded-full bg-chat-hover px-1.5 py-0.5 align-baseline text-xs leading-[18px] text-chat-muted! no-underline hover:bg-chat-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand"
      >
        <SourceIcon url={href ?? ""} icon={icon} />
        <span className="min-w-0 truncate">{children}</span><span className="sr-only"> 원문 (새 탭에서 열림)</span>
      </a>
    );
  }
  return <a href={href} title={title} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{children}</a>;
}

const ANSWER_COMPONENTS: Components = { a: AnswerLink };

/** 웹 채팅 v2: 답변 카드 안에 본문·출처, 카드 밖에 피드백을 배치합니다. */
export default function AssistantMessage({ thread, message, isStreaming, statusText, feedbackBusy }: AssistantMessageProps) {
  const { streaming } = useChatStore();
  const stopped = message.text === STOPPED_TEXT || message.text.endsWith(STOPPED_SUFFIX);
  const text = stopped
    ? message.text === STOPPED_TEXT ? "" : message.text.slice(0, -STOPPED_SUFFIX.length)
    : message.text;
  const isComplete = !isStreaming && !message.error && !stopped;
  const citation = useMemo(() => prepareAnswerCitations(text, message.sources ?? []), [text, message.sources]);
  const showSources = citation.sources.length > 0 && !isStreaming;

  return (
    <div className="flex w-fit max-w-[90%] min-w-0 flex-col gap-1 self-start sm:max-w-[85%]">
      <article aria-label="챗봇 답변" aria-busy={isStreaming} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-chat-border bg-chat-surface px-3 py-2 text-chat-ink-2 sm:px-4 sm:py-3">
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
            components={ANSWER_COMPONENTS}
            isAnimating={isStreaming}
            className="min-w-0 space-y-3 text-sm leading-relaxed wrap-anywhere sm:text-base [&_li]:py-0 [&_a]:text-chat-brand-text [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-bold [&_pre]:text-[13px] [&_table]:text-sm"
          >
            {citation.markdown}
          </Streamdown>
        ) : null}

        {stopped && <p role="status" className="pt-2 text-xs leading-[18px] text-chat-sidebar-muted">응답이 중지되었습니다.</p>}

        {showSources && <SourceCards sources={citation.sources} />}
      </article>

      {isComplete && <FeedbackBar thread={thread} message={message} disabled={feedbackBusy} />}
      {!isStreaming && !isComplete && (message.error || stopped) && <AnswerReportLink className="pl-1" />}
      {isComplete && <FollowUpChips questions={message.followUps} onPick={(question) => sendMessage(thread.id, question)} disabled={hasActiveStream(streaming)} />}
    </div>
  );
}

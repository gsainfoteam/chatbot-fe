import { createContext, memo, useContext, useLayoutEffect, useMemo, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { Streamdown, type Components } from "streamdown";
import { code } from "@streamdown/code";
import { resumeGeneration, sendMessage, STOPPED_SUFFIX, STOPPED_TEXT } from "../chatStore";
import type { ChatSource, ChatThread, ThreadMessage } from "../types";
import SourceLink from "./SourceLink";
import SourceCards from "./SourceCards";
import SourceIcon from "./SourceIcon";
import { CITATION_TITLE, prepareAnswerCitations } from "../answerCitations";
import FeedbackBar from "./FeedbackBar";
import AnswerReportLink from "./AnswerReportLink";
import FollowUpChips from "./FollowUpChips";
import { recordGenerationCommit } from "../generationTiming";
import AgentSteps from "../../widget/AgentSteps";
import { toAgentSteps } from "../generationSteps";
import { formatAnswerDuration } from "../answerDuration";
import { ANSWER_PREPARING } from "../generationProgress";
import { sourceKey } from "../sourceUtils";

const CitationSourcesContext = createContext<ReadonlyMap<string, ChatSource>>(new Map());

const progressTheme = {
  "--color-text": "var(--chat-ink-2)",
  "--color-text-secondary": "var(--chat-sidebar-muted)",
  "--color-primary": "var(--chat-brand-text)",
  "--color-border": "var(--chat-border)",
} as CSSProperties;

interface AssistantMessageProps {
  thread: ChatThread;
  message: ThreadMessage;
  isStreaming: boolean;
  statusText: string;
  feedbackBusy: boolean;
  actionsDisabled: boolean;
}

/** Only links annotated by the full-answer citation parser become inline badges. */
function AnswerLink(props: (ComponentProps<"a"> | Record<string, unknown>) & { session?: string }) {
  const sources = useContext(CitationSourcesContext);
  const href = typeof props.href === "string" ? props.href : undefined;
  const previewTitle = href ? sources.get(sourceKey(href) ?? "")?.title : undefined;
  const title = typeof props.title === "string" ? props.title : undefined;
  const children = props.children as ReactNode;
  if (title === CITATION_TITLE) {
    const icon = children === "Ziggle" ? "ziggle" : children === "문서" || children === "이미지" ? "link" : "globe";
    return (
      <SourceLink
        session={props.session}
        href={href}
        previewTitle={previewTitle}
        target="_blank"
        rel="noopener noreferrer"
        data-source-citation=""
        className="mx-0.5 inline-flex max-w-full items-center gap-1 rounded-full bg-chat-hover px-1.5 py-0.5 align-baseline text-xs leading-[18px] text-chat-muted! no-underline hover:bg-chat-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand"
      >
        <SourceIcon url={href ?? ""} icon={icon} />
        <span className="min-w-0 truncate">{children}</span><span className="sr-only"> 원문 (새 탭에서 열림)</span>
      </SourceLink>
    );
  }
  return <SourceLink session={props.session} href={href} previewTitle={previewTitle || title} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{children}</SourceLink>;
}


/** 웹 채팅 v2: 답변 카드 안에 본문·출처, 카드 밖에 피드백을 배치합니다. */
function AssistantMessage({ thread, message, isStreaming, statusText, feedbackBusy, actionsDisabled }: AssistantMessageProps) {
  useLayoutEffect(() => { recordGenerationCommit(message.generation?.generationId); }, [message]);
  const session = message.generation?.sessionFingerprint;
  const components = useMemo<Components>(() => ({ a: (props) => <AnswerLink {...props} session={session} /> }), [session]);
  const stopped = message.text === STOPPED_TEXT || message.text.endsWith(STOPPED_SUFFIX);
  const text = stopped
    ? message.text === STOPPED_TEXT ? "" : message.text.slice(0, -STOPPED_SUFFIX.length)
    : message.text;
  const isComplete = !isStreaming && !message.error && !stopped && (!message.generation || message.generation.status === "completed" || (message.generation.kind === "regenerate" && !!message.serverId));
  const citation = useMemo(() => prepareAnswerCitations(text, message.sources ?? []), [text, message.sources]);
  const citationSources = useMemo(() => new Map(citation.sources.map((source) => [sourceKey(source.url)!, source])), [citation.sources]);
  const showSources = citation.sources.length > 0 && !isStreaming;
  const steps = useMemo(() => toAgentSteps(message.generationSteps, message.generation?.status), [message.generationSteps, message.generation?.status]);
  const duration = isComplete ? formatAnswerDuration(message.answerDurationMs) : undefined;
  const durationLabel = duration ? (
    <span className="inline-flex shrink-0 items-center gap-2 text-[11px] leading-[18px] whitespace-nowrap tabular-nums text-chat-subtle">
      {steps.length > 0 && <span aria-hidden="true">·</span>}
      <span><span className="sr-only">답변 생성 시간 </span>{duration}</span>
    </span>
  ) : null;

  return (
    <div className="flex w-fit max-w-[90%] min-w-0 flex-col gap-1 self-start sm:max-w-[85%]">
      <article aria-label="챗봇 답변" aria-busy={isStreaming} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-chat-border bg-chat-surface px-3 py-2 text-chat-ink-2 sm:px-4 sm:py-3">
        {steps.length > 0 && (
          <div className="min-w-0 text-sm leading-[21px]" style={progressTheme}>
            <AgentSteps steps={steps} live={isStreaming && !text && !message.error} liveText={statusText} summarySuffix={durationLabel} />
          </div>
        )}
        {steps.length === 0 && durationLabel}
        {!text && isStreaming && steps.length === 0 ? (
          <div role="status" className="flex items-center gap-1.5 text-sm leading-[21px] text-chat-sidebar-muted">
            <span className="loading-text-shimmer">{statusText || ANSWER_PREPARING}</span>
            <span aria-hidden="true" className="flex items-center gap-1 text-chat-subtle">
              <span className="thinking-dot" /><span className="thinking-dot" /><span className="thinking-dot" />
            </span>
          </div>
        ) : message.error ? (
          <p role="alert" className="text-sm leading-[21px] break-words text-chat-sidebar-muted">{text}</p>
        ) : text ? (
          <CitationSourcesContext.Provider value={citationSources}>
            <Streamdown
              plugins={{ code }}
              components={components}
              isAnimating={isStreaming}
              className="min-w-0 space-y-3 text-sm leading-relaxed wrap-anywhere sm:text-base [&_li]:py-0 [&_a]:text-chat-brand-text [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-bold [&_pre]:text-[13px] [&_table]:text-sm"
            >
              {citation.markdown}
            </Streamdown>
          </CitationSourcesContext.Provider>
        ) : null}

        {message.generationNotice && <p role="status" className="text-xs leading-relaxed text-chat-sidebar-muted">{message.generationNotice}</p>}
        {message.generation?.phase === "paused" && <button type="button" disabled={actionsDisabled} onClick={() => resumeGeneration(thread.id, message.id)} className="self-start rounded-full border border-chat-border px-3 py-1 text-xs text-chat-muted disabled:opacity-50">답변 다시 연결</button>}
        {stopped && <p role="status" className="pt-2 text-xs leading-[18px] text-chat-sidebar-muted">응답이 중지되었습니다.</p>}

        {showSources && <SourceCards sources={citation.sources} />}
      </article>

      {isComplete && <FeedbackBar thread={thread} message={message} disabled={feedbackBusy} />}
      {!isStreaming && !isComplete && (message.error || stopped) && <AnswerReportLink className="pl-1" />}
      {isComplete && <FollowUpChips questions={message.followUps} onPick={(question) => sendMessage(thread.id, question)} disabled={actionsDisabled} />}
    </div>
  );
}

// A changing thread array must not reparse every historical answer on each token batch.
export default memo(AssistantMessage, (previous, next) =>
  previous.thread.id === next.thread.id && previous.message === next.message &&
  previous.isStreaming === next.isStreaming && previous.statusText === next.statusText &&
  previous.feedbackBusy === next.feedbackBusy && previous.actionsDisabled === next.actionsDisabled);

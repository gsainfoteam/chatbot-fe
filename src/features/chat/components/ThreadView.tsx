import { useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { ArrowDown } from "lucide-react";
import { cn } from "@/lib/utils";
import Composer from "./Composer";
import ChatFooter from "./ChatFooter";
import MessageList from "./MessageList";
import {
  hasActiveStream,
  sendMessage,
  stopStreaming,
  useChatStore,
  useStreaming,
  useThread,
} from "../chatStore";
import type { ChatImageAttachment } from "../imageAttachments";
import { useChatScroll } from "../useChatScroll";

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";

/** 대화 화면: 메시지 스크롤 영역 + 입력창 + 푸터. 대화 관리는 사이드바에서 처리합니다. */
export default function ThreadView() {
  const { threadId } = useParams();
  const thread = useThread(threadId);
  const streaming = useStreaming(threadId);
  const { streaming: streamingByThread } = useChatStore();
  const [value, setValue] = useState("");
  const lastUserMessageId = thread?.messages.filter((message) => message.role === "user").at(-1)?.id;
  const { scrollRef, contentRef, onScroll, showScrollButton, showBottomFade, scrollToLatest } =
    useChatScroll(threadId, lastUserMessageId);

  if (!thread) return <Navigate to="/" replace />;

  // 위젯 세션이 하나라 다른 대화가 답변을 받는 동안은 이 대화에서 질문할 수 없다
  // TODO(BE 연결): 429(질문 횟수 초과) 안내가 생기면 입력창 위에 안내를 띄우고 잠근다
  const otherStreaming = !streaming && hasActiveStream(streamingByThread);

  const handleSubmit = (images: ChatImageAttachment[]) => {
    if (!sendMessage(thread.id, value, { images })) return false;
    setValue("");
    return true;
  };

  return (
    <>
      <h1 className="sr-only">{thread.title}</h1>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          aria-label="대화 내용"
          tabIndex={0}
          className="h-full overflow-y-auto overscroll-contain px-4 pt-6 pb-4 outline-none sm:px-6 lg:px-12 lg:pt-8"
        >
          <div ref={contentRef}>
            <MessageList thread={thread} streaming={streaming} />
          </div>
        </div>
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-linear-to-b from-chat-surface/0 to-chat-surface transition-opacity duration-150 motion-reduce:transition-none",
            showBottomFade ? "opacity-100" : "opacity-0",
          )}
        />
        {showScrollButton && (
          <button
            type="button"
            onClick={scrollToLatest}
            aria-label={streaming ? "답변 생성 중, 최신 답변으로 이동" : "최신 답변으로 이동"}
            className={cn(
              "absolute bottom-3 left-1/2 z-10 flex size-9 -translate-x-1/2 items-center justify-center rounded-full border border-chat-border bg-chat-surface text-chat-muted shadow-md transition-colors hover:bg-chat-hover active:scale-95",
              FOCUS_RING,
            )}
          >
            {streaming ? (
              <span className="flex items-center gap-0.5" aria-hidden="true">
                <span className="thinking-dot" />
                <span className="thinking-dot" />
                <span className="thinking-dot" />
              </span>
            ) : (
              <ArrowDown className="size-[18px]" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <div className="relative z-10 flex shrink-0 justify-center px-4 pb-1 sm:px-6 lg:px-12">
        <Composer
          variant="inline"
          value={value}
          onChange={setValue}
          onSubmit={handleSubmit}
          streaming={!!streaming}
          onStop={() => stopStreaming(thread.id)}
          disabled={otherStreaming}
          placeholder="이어서 질문해 주세요"
          ariaLabel="이어서 질문하기"
        />
      </div>

      <ChatFooter showCredit compact />
    </>
  );
}

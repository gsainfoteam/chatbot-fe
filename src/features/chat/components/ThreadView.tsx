import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowDown, Share } from "lucide-react";
import { cn } from "@/lib/utils";
import Composer from "./Composer";
import ChatFooter from "./ChatFooter";
import MessageList from "./MessageList";
import ThreadMenu from "./ThreadMenu";
import { useChatShell } from "../chatShellContext";
import {
  hasActiveStream,
  sendMessage,
  stopStreaming,
  useChatStore,
  useStreaming,
  useThread,
} from "../chatStore";
import type { ChatImageAttachment } from "../imageAttachments";
import type { ChatThread } from "../types";
import { useChatScroll } from "../useChatScroll";

const COPIED_DURATION_MS = 1500;

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";

/** 상단 '새 질문 / 질문 기록' 버튼 (Figma 최종 03 '대화 전용 메뉴': h44, radius 10) */
const MENU_BUTTON =
  "flex h-11 shrink-0 items-center justify-center rounded-chat-md border px-[18px] text-sm font-medium text-chat-ink transition-colors";

/** 공유용 평문 대화록: "질문: …\n답변: …\n\n" 반복 + 출처 한 줄 */
function buildTranscript(thread: ChatThread): string {
  const body = thread.messages
    .filter(
      (message) =>
        message.text.trim().length > 0 || (message.images?.length ?? 0) > 0,
    )
    .map((message) => {
      if (message.role !== "user") return `답변: ${message.text}\n`;
      const imageNote = message.images?.length
        ? `${message.text.trim() ? " " : ""}(첨부 이미지 ${message.images.length}장)`
        : "";
      return `질문: ${message.text}${imageNote}`;
    })
    .join("\n");
  return `${body}\nGIST 챗봇 · ${window.location.origin}`;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * 대화(스레드) 화면 (Figma 최종 03): 대화 전용 메뉴 + 메시지 스크롤 영역 + 입력창 + 푸터.
 * ThreadPage가 threadId를 key로 넘기므로 대화가 바뀌면 입력 중인 내용·복사 상태가 초기화됩니다.
 */
export default function ThreadView() {
  const { threadId } = useParams();
  const thread = useThread(threadId);
  const streaming = useStreaming(threadId);
  const { streaming: streamingByThread } = useChatStore();
  const { sidebarCollapsed, drawerOpen, toggleSidebar, menuButtonRef } = useChatShell();
  const [value, setValue] = useState("");
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  const lastUserMessageId = thread?.messages.filter((message) => message.role === "user").at(-1)?.id;
  const { scrollRef, contentRef, onScroll, showScrollButton, showBottomFade, scrollToLatest } =
    useChatScroll(threadId, lastUserMessageId);

  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  if (!thread) return <Navigate to="/" replace />;

  // 위젯 세션이 하나라 다른 대화가 답변을 받는 동안은 이 대화에서 질문할 수 없다
  // TODO(BE 연결): 429(질문 횟수 초과) 안내가 생기면 입력창 위에 안내를 띄우고 잠근다
  const otherStreaming = !streaming && hasActiveStream(streamingByThread);

  const handleShare = async () => {
    const text = buildTranscript(thread);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: thread.title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(
        () => setCopied(false),
        COPIED_DURATION_MS,
      );
    } catch (error) {
      if (isAbortError(error)) return; // 사용자가 공유 시트를 닫음
      // 그 외 실패(권한 없음 등)는 조용히 무시
    }
  };

  const handleSubmit = (images: ChatImageAttachment[]) => {
    if (!sendMessage(thread.id, value, { images })) return false;
    setValue("");
    return true;
  };

  return (
    <>
      <h1 className="sr-only">{thread.title}</h1>

      {/* 대화 전용 메뉴: 새 질문 / 질문 기록(사이드바 열고 닫기) + 공유 · 더 보기 */}
      <div className="shrink-0 px-4 pt-4 sm:px-6 lg:px-12 lg:pt-6">
        <div className="mx-auto flex w-full max-w-[832px] items-center gap-3">
          <Link
            to="/"
            className={cn(
              MENU_BUTTON,
              "border-chat-border bg-chat-surface hover:bg-chat-hover",
              FOCUS_RING,
            )}
          >
            새 질문
          </Link>
          {/* 모바일에서는 드로어를 여는 메뉴 버튼 역할도 하므로 드로어가 닫히면 포커스가 여기로 돌아온다 */}
          <button
            ref={menuButtonRef}
            type="button"
            onClick={toggleSidebar}
            aria-expanded={drawerOpen || undefined}
            className={cn(
              MENU_BUTTON,
              "border-chat-border bg-chat-surface hover:bg-chat-hover",
              // 데스크톱에서 사이드바가 펼쳐져 있으면 선택된 상태(brand-50)로 보인다
              !sidebarCollapsed &&
                "lg:border-transparent lg:bg-chat-brand-50 lg:hover:bg-chat-brand-100/70",
              FOCUS_RING,
            )}
          >
            질문 기록
          </button>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => void handleShare()}
              className={cn(
                "flex h-9 items-center gap-1.5 rounded-chat-md px-3 text-sm font-medium text-chat-ink-2 transition-colors hover:bg-chat-hover",
                FOCUS_RING,
              )}
            >
              <Share className="size-[17px]" strokeWidth={1.8} aria-hidden="true" />
              {copied ? "복사됨" : "공유"}
            </button>
            <ThreadMenu thread={thread} />
          </div>
        </div>
      </div>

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
            aria-label="최신 답변으로 이동"
            title="최신 답변으로 이동"
            className={cn(
              "absolute bottom-3 left-1/2 z-10 flex size-9 -translate-x-1/2 items-center justify-center rounded-full border border-chat-border bg-chat-surface text-chat-muted shadow-md transition-colors hover:bg-chat-hover active:scale-95",
              FOCUS_RING,
            )}
          >
            <ArrowDown className="size-[18px]" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="relative z-10 flex shrink-0 justify-center px-4 pb-2.5 sm:px-6 lg:px-12">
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

      <ChatFooter showCredit />
    </>
  );
}

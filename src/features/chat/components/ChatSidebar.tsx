import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Plus, Search, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover } from "@base-ui/react/popover";
import { useChatStore } from "../chatStore";
import { filterThreads, groupThreadsByDate } from "../threadGroups";
import type { ChatThread } from "../types";
import DeleteThreadDialog from "./DeleteThreadDialog";
import DevConsoleButton from "./DevConsoleButton";
import { QuestionCircleIcon, SidebarToggleIcon } from "./SidebarIcons";

interface ChatSidebarProps {
  /** desktop: 사이드바 접기 / drawer: 드로어 닫기 */
  variant: "desktop" | "drawer";
  onClose: () => void;
  /** 값이 바뀔 때마다 질문 검색 입력에 포커스 (레일의 검색 아이콘으로 열었을 때) */
  focusSearchToken?: number;
}

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";
/** 촘촘히 붙은 행용 얇은 포커스 링 (옆 행을 넘지 않도록 1px, 오프셋 1px) */
const ROW_FOCUS_RING =
  "focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-chat-brand";

/**
 * 좌측 사이드바(240px):
 * 로고 · 접기 / 새 질문 / 질문 검색 / 날짜별 질문 기록 / 하단 '관리자 콘솔 바로가기'.
 * drawer 변형은 ChatShell의 드로어 래퍼가 폭을 정하므로 w-full로 채웁니다.
 */
export default function ChatSidebar({
  variant,
  onClose,
  focusSearchToken = 0,
}: ChatSidebarProps) {
  const { threads } = useChatStore();
  const { threadId } = useParams<{ threadId: string }>();
  const { pathname } = useLocation();
  const onHome = pathname === "/";
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ChatThread | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusSearchToken > 0) searchInputRef.current?.focus();
  }, [focusSearchToken]);

  const isDrawer = variant === "drawer";
  const closeLabel = isDrawer ? "사이드바 닫기" : "사이드바 접기";

  const filtered = filterThreads(threads, query);
  const groups = groupThreadsByDate(filtered);
  const emptyText =
    threads.length === 0
      ? "아직 나눈 대화가 없어요."
      : filtered.length === 0
        ? "검색 결과가 없어요."
        : null;

  return (
    <aside
      className={cn(
        "flex h-full flex-col gap-4 border-r border-chat-sidebar-border bg-chat-sidebar p-4 text-chat-sidebar-ink",
        isDrawer ? "w-full" : "w-[240px]",
      )}
    >
      {/* 로고 + 접기 */}
      <div className="flex h-10 shrink-0 items-center justify-between">
        {/*
          로고는 접힌 레일의 로고와 같은 자리(가로 중심 31.5px)에 둬서 여닫을 때 움직이지 않게 한다.
          사이드바 여백(16px)에서 1.5px 오른쪽으로 맞춘다.
          'GIST 챗봇' 문구는 로고 바로 옆(10px)에 붙이고, Bold 18px·자간 -2% 한 가지 색으로 쓴다
        */}
        <Link
          to="/"
          className={cn(
            "ml-[1.5px] flex min-w-0 items-center gap-2.5 rounded-chat-sm",
            FOCUS_RING,
          )}
        >
          <img
            src="/logo-mark.svg"
            alt=""
            aria-hidden="true"
            className="h-[26px] w-7 shrink-0 object-contain"
          />
          <span className="truncate text-lg leading-normal font-bold tracking-[-0.02em]">
            GIST 챗봇
          </span>
        </Link>
        {/* 드로어로 열리면 ChatShell이 이 버튼(data-sidebar-close)에 먼저 포커스를 준다. 호버 툴팁 없이 aria-label만 둔다 */}
        <button
          type="button"
          onClick={onClose}
          data-sidebar-close=""
          aria-label={closeLabel}
          className={cn(
            "-mr-1 flex size-9 shrink-0 items-center justify-center rounded-chat-md text-chat-sidebar-muted transition-colors hover:bg-chat-hover hover:text-chat-sidebar-ink",
            FOCUS_RING,
          )}
        >
          <SidebarToggleIcon className="h-[18px] w-[23px]" aria-hidden="true" />
        </button>
      </div>

      {/*
        새 질문: 기본은 배경·테두리 없이, 호버하면 연한 브랜드 바탕
      */}
      <div className="flex shrink-0 flex-col">
        <Link
          to="/"
          aria-current={onHome ? "page" : undefined}
          className={cn(
            "flex h-9 items-center gap-2 rounded-chat-md px-3 text-sm font-medium text-chat-sidebar-muted transition-colors hover:bg-chat-brand-50 hover:text-chat-brand-strong pointer-coarse:min-h-11",
            FOCUS_RING,
          )}
        >
          <Plus className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />새 질문
        </Link>
      </div>

      {/* 질문 기록 (포커스 링이 잘리지 않도록 목록에 -mx-1 px-1 여유를 둠) */}
      <nav aria-labelledby="chat-history-heading" className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="flex shrink-0 items-center justify-between">
          <h2 id="chat-history-heading" className="text-sm leading-normal font-semibold">
            질문 기록
          </h2>
          {/*
            도움말 (다른 툴팁과 같은 tooltip-content 모양): 마우스를 올리면 툴팁처럼 잠깐 열리고,
            클릭하면 커서를 옮겨도 그 자리에 고정된다. 다시 누르거나 바깥을 누르거나 Esc를 누르면 닫힌다
          */}
          <Popover.Root>
            <Popover.Trigger
              openOnHover
              delay={250}
              aria-label="질문 기록 안내"
              className={cn(
                "flex size-6 items-center justify-center rounded-full text-chat-sidebar-muted transition-colors hover:bg-chat-sidebar-border data-[popup-open]:bg-chat-sidebar-border",
                FOCUS_RING,
              )}
            >
              <QuestionCircleIcon className="size-4" aria-hidden="true" />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner side="right" sideOffset={6} className="isolate z-[80]">
                <Popover.Popup className="tooltip-content max-w-72 rounded-chat-md border px-3.5 py-2.5 font-chat text-xs leading-relaxed shadow-md outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
                  대화 기록은 같은 기기에서만 저장돼요.
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>

        {/*
          질문 검색: 공용 검색 입력과 같은 모양 (회색 테두리, 포커스 시 브랜드 테두리 + 연한 링).
          브라우저 기본 지우기(X)는 숨기고, 입력이 있을 때만 디자인에 맞춘 지우기 버튼을 보여준다.
          Esc로도 검색어를 지울 수 있다(검색어가 있을 때는 드로어가 닫히지 않게 막는다)
        */}
        <div className="relative shrink-0">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-chat-subtle"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Escape" || !query) return;
              e.preventDefault();
              e.stopPropagation();
              setQuery("");
            }}
            aria-label="질문 검색"
            placeholder="질문 검색"
            className={cn(
              "h-9 w-full rounded-chat-md border border-chat-border bg-chat-surface pl-9 text-sm text-chat-ink outline-none transition-colors placeholder:text-chat-subtle focus:border-chat-brand focus:ring-2 focus:ring-chat-brand/20 pointer-coarse:min-h-11 [&::-webkit-search-cancel-button]:appearance-none",
              query ? "pr-9" : "pr-3",
            )}
          />
          {query && (
            <button
              type="button"
              aria-label="검색어 지우기"
              onClick={() => {
                setQuery("");
                searchInputRef.current?.focus();
              }}
              className={cn(
                "absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-chat-subtle transition-colors hover:bg-chat-hover hover:text-chat-ink pointer-coarse:size-8",
                ROW_FOCUS_RING,
              )}
            >
              <X className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 pb-1 [scrollbar-width:thin]">
          {emptyText ? (
            <p className="text-[13px] leading-normal text-chat-sidebar-muted">{emptyText}</p>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="flex flex-col gap-1">
                <div className="text-[13px] leading-normal text-chat-sidebar-muted">
                  {group.label}
                </div>
                {group.threads.map((thread) => {
                  const active = thread.id === threadId;
                  return (
                    // 쓰레기통은 호버·포커스 시 나타나고, 터치 기기에서는 항상 보인다
                    <div key={thread.id} className="group relative">
                      <Link
                        to={`/c/${thread.id}`}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "block truncate rounded-chat-md border py-2 pr-10 pl-3 text-sm leading-normal font-medium transition-colors pointer-coarse:min-h-11",
                          FOCUS_RING,
                          // 선택된 대화: 브랜드 테두리 + 옅은 브랜드 바탕 (글자는 대비를 위해 한 단계 진한 브랜드색)
                          active
                            ? "border-chat-brand bg-chat-brand-50 text-chat-brand-strong"
                            : "border-transparent text-chat-sidebar-muted group-hover:bg-chat-hover group-hover:text-chat-sidebar-ink group-focus-within:bg-chat-hover",
                        )}
                      >
                        {thread.title}
                      </Link>
                      <button
                        type="button"
                        aria-label={`"${thread.title}" 대화 삭제`}
                        onClick={() => setPendingDelete(thread)}
                        className={cn(
                          "absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-chat-sm text-chat-sidebar-muted opacity-0 transition-opacity hover:bg-chat-brand-100/60 hover:text-destructive group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100",
                          ROW_FOCUS_RING,
                        )}
                      >
                        <Trash2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </nav>

      <DevConsoleButton />

      <DeleteThreadDialog thread={pendingDelete} onClose={() => setPendingDelete(null)} />
    </aside>
  );
}

import { ConsolePage } from "./ConsolePage";

interface ConsolePageSkeletonProps {
  label?: string;
}

/** 콘솔 페이지 초기 권한 확인·진입 시 레이아웃(사이드바/헤더) 안에서 자연스럽게 표시되는 스켈레톤 UI */
export default function ConsolePageSkeleton({
  label = "페이지를 불러오는 중...",
}: ConsolePageSkeletonProps) {
  return (
    <ConsolePage>
      <div role="status" aria-busy="true" aria-label={label}>
        <span className="sr-only">{label}</span>

        {/* 헤더 스켈레톤 */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4 sm:mb-8">
          <div className="space-y-2.5">
            <div className="h-7 w-40 animate-pulse rounded-chat-md bg-chat-hover" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded-chat-sm bg-chat-hover/80" />
          </div>
          <div className="h-10 w-28 animate-pulse rounded-chat-md bg-chat-hover" />
        </div>

        {/* 상단 컨텍스트/필터 바 스켈레톤 */}
        <div className="mb-4 rounded-chat-lg border border-chat-border bg-chat-sidebar/70 p-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="h-8 w-24 animate-pulse rounded-chat-md bg-chat-hover" />
            <div className="h-8 w-28 animate-pulse rounded-chat-md bg-chat-hover/80" />
            <div className="h-8 w-28 animate-pulse rounded-chat-md bg-chat-hover/80" />
            <div className="ml-auto hidden h-8 w-36 animate-pulse rounded-chat-md bg-chat-hover/80 sm:block" />
          </div>
        </div>

        {/* 본문 카드 스켈레톤 */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-3 rounded-chat-lg border border-chat-border bg-chat-surface p-5">
            <div className="h-4 w-32 animate-pulse rounded-chat-sm bg-chat-hover" />
            <div className="h-9 w-full animate-pulse rounded-chat-md bg-chat-hover/70" />
            <div className="h-24 w-full animate-pulse rounded-chat-md bg-chat-hover/50" />
          </div>
          <div className="space-y-3 rounded-chat-lg border border-chat-border bg-chat-surface p-5">
            <div className="h-4 w-36 animate-pulse rounded-chat-sm bg-chat-hover" />
            <div className="h-9 w-full animate-pulse rounded-chat-md bg-chat-hover/70" />
            <div className="h-24 w-full animate-pulse rounded-chat-md bg-chat-hover/50" />
          </div>
        </div>
      </div>
    </ConsolePage>
  );
}

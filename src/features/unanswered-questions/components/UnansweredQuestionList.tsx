import { Inbox as InboxIcon } from "lucide-react";
import { Button } from "@/components/common";
import { cn } from "@/lib/utils";
import type {
  UnansweredQuestion,
  UnansweredQuestionStatusFilter,
} from "../types";
import { formatQuestionDateTime } from "../utils";

interface UnansweredQuestionListProps {
  questions: UnansweredQuestion[];
  selectedId: string | null;
  searchQuery: string;
  statusFilter: UnansweredQuestionStatusFilter;
  totalCount?: number;
  hasNext?: boolean;
  listLoading: boolean;
  listError: string | null;
  onSelect: (question: UnansweredQuestion) => void;
  onRetryFetch: () => void;
}

function StatusBadge({ status }: { status: UnansweredQuestion["status"] }) {
  if (status === "resolved") {
    return (
      <span className="inline-flex shrink-0 items-center rounded bg-green-50 px-1.5 py-0.5 text-xs font-medium text-green-700">
        해결됨
      </span>
    );
  }

  return (
    <span className="inline-flex shrink-0 items-center rounded bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800">
      미해결
    </span>
  );
}

export default function UnansweredQuestionList({
  questions,
  selectedId,
  searchQuery,
  statusFilter,
  totalCount,
  hasNext,
  listLoading,
  listError,
  onSelect,
  onRetryFetch,
}: UnansweredQuestionListProps) {
  return (
    <section
      aria-label="미답변 질문 목록"
      className="flex min-w-0 flex-col overflow-hidden rounded-chat-lg border border-chat-border bg-chat-surface lg:h-[calc(100dvh-260px)] lg:min-h-[460px] lg:max-h-[700px]"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-chat-border px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-chat-ink">질문 목록</h2>
          {totalCount != null && (
            <span className="rounded-full bg-chat-hover px-1.5 py-0.5 text-[11px] leading-none font-medium text-chat-muted">
              {totalCount.toLocaleString()}
            </span>
          )}
        </div>
        {hasNext ? (
          <span className="text-xs text-chat-subtle">최대 100건 표시</span>
        ) : selectedId == null ? (
          <span className="text-xs text-chat-subtle">항목 선택 시 상세 표시</span>
        ) : null}
      </div>

      <div className="min-h-[280px] flex-1 overflow-y-auto">
        {listLoading ? (
          <div
            role="status"
            aria-label="질문 목록을 불러오는 중"
            className="divide-y divide-chat-border"
          >
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="space-y-2.5 px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-4 w-3/4 animate-pulse rounded-chat-sm bg-chat-hover" />
                  <div className="h-5 w-12 animate-pulse rounded bg-chat-hover/80" />
                </div>
                <div className="h-3 w-1/2 animate-pulse rounded-chat-sm bg-chat-hover/60" />
              </div>
            ))}
          </div>
        ) : listError ? (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-red-600">{listError}</p>
            <Button variant="secondary" size="sm" onClick={onRetryFetch}>
              다시 시도
            </Button>
          </div>
        ) : questions.length === 0 ? (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-2 p-6 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-chat-sidebar text-chat-subtle">
              <InboxIcon className="size-5" />
            </span>
            <p className="text-sm text-chat-subtle">
              {searchQuery.trim() || statusFilter !== "all"
                ? "조건에 맞는 미답변 질문이 없습니다."
                : "표시할 미답변 질문이 없습니다."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-chat-border">
            {questions.map((question) => {
              const selected = selectedId === question.id;
              return (
                <li key={question.id}>
                  <button
                    type="button"
                    aria-current={selected ? "true" : undefined}
                    onClick={() => onSelect(question)}
                    className={cn(
                      "w-full cursor-pointer border-l-2 px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-chat-brand",
                      selected
                        ? "border-chat-brand bg-chat-brand-50"
                        : "border-transparent hover:bg-chat-sidebar",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p
                        className={cn(
                          "line-clamp-2 text-sm leading-5",
                          selected
                            ? "font-semibold text-chat-ink"
                            : "font-medium text-chat-ink",
                        )}
                      >
                        {question.question}
                      </p>
                      <StatusBadge status={question.status} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-chat-subtle">
                      <span>{formatQuestionDateTime(question.createdAt)}</span>
                      {question.occurrenceCount != null && (
                        <span>발생 {question.occurrenceCount}회</span>
                      )}
                      {question.widgetKeyName && (
                        <span>{question.widgetKeyName}</span>
                      )}
                      {question.askedAgainAfterResolved && (
                        <span className="font-medium text-amber-700">
                          해결 후 재발
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

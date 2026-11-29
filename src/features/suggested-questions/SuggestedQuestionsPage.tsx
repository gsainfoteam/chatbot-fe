import { ConsolePage, ConsolePageHeader } from "@/features/console/ConsolePage";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus, RefreshCw } from "lucide-react";
import { Button, Select } from "@/components/common";
import { adminErrorMessage } from "@/api/adminError";
import { getAdminSuggestedQuestions, suggestedQuestionKeys } from "./api";
import { suggestedSourceLabel } from "./sourceLabel";
import type { SuggestedQuestionFilters } from "./types";
import { displayDate, STATUS_LABELS } from "./utils";
import QuestionEditor from "./QuestionEditor";

const STATUS_COLORS = {
  PENDING: "bg-amber-50 text-amber-700",
  APPROVED: "bg-green-50 text-green-700",
  REJECTED: "bg-chat-hover text-chat-muted",
};

export default function SuggestedQuestionsPage() {
  const [filters, setFilters] = useState<SuggestedQuestionFilters>({
    page: 1,
    status: "PENDING",
    source: "all",
    expiry: "all",
  });
  const [editor, setEditor] = useState<{ id: string | null } | null>(null);
  const [notice, setNotice] = useState("");
  const query = useQuery({
    queryKey: suggestedQuestionKeys.list(filters),
    queryFn: ({ signal }) => getAdminSuggestedQuestions(filters, signal),
    staleTime: 0,
  });
  const updateFilter = (patch: Partial<SuggestedQuestionFilters>) => {
    setFilters((current) => ({ ...current, ...patch, page: 1 }));
    setNotice("");
  };
  const data = query.data;

  return (
    <ConsolePage>
      <ConsolePageHeader
        title="추천 질문 관리"
        description="첫 화면에 노출할 질문을 등록하고, AI가 만든 질문을 검수하세요."
        actions={
          <Button
            leftIcon={<Plus className="size-4" />}
            onClick={() => {
              setNotice("");
              setEditor({ id: null });
            }}
          >
            질문 직접 등록
          </Button>
        }
      />
      {notice && (
        <p
          role="status"
          className="mb-5 rounded-chat-md border border-green-100 bg-green-50 p-4 text-sm text-green-800"
        >
          {notice}
        </p>
      )}
      <div className="flex flex-wrap items-end gap-4 rounded-chat-lg border border-chat-border bg-chat-sidebar/70 p-4">
        <Select
          label="검수 상태"
          className="sm:w-44"
          value={filters.status}
          onValueChange={(status) =>
            updateFilter({
              status: status as SuggestedQuestionFilters["status"],
            })
          }
          options={[
            { value: "PENDING", label: "검수 대기" },
            { value: "APPROVED", label: "승인" },
            { value: "REJECTED", label: "거절" },
            { value: "all", label: "전체 상태" },
          ]}
        />
        <Select
          label="생성 출처"
          className="sm:w-44"
          value={filters.source}
          onValueChange={(source) =>
            updateFilter({
              source: source as SuggestedQuestionFilters["source"],
            })
          }
          options={[
            { value: "all", label: "전체 출처" },
            { value: "AI", label: "AI 생성" },
            { value: "ADMIN", label: "관리자 등록" },
          ]}
        />
        <Select
          label="노출 기한"
          className="sm:w-44"
          value={filters.expiry}
          onValueChange={(expiry) =>
            updateFilter({
              expiry: expiry as SuggestedQuestionFilters["expiry"],
            })
          }
          options={[
            { value: "all", label: "전체 기한" },
            { value: "active", label: "기한 유효" },
            { value: "expired", label: "기한 만료" },
          ]}
        />
        <Button
          variant="secondary"
          loading={query.isFetching}
          leftIcon={<RefreshCw className="size-4" />}
          onClick={() => void query.refetch()}
        >
          새로고침
        </Button>
      </div>
      <section
        aria-label="추천 질문 목록"
        className="mt-6 overflow-hidden rounded-chat-lg border border-chat-border"
      >
        <div className="flex items-center justify-between border-b border-chat-border px-5 py-4">
          <h2 className="text-sm font-semibold text-chat-ink">질문 목록</h2>
          <span className="text-xs text-chat-subtle">
            {data
              ? `${data.page.filteredTotal.toLocaleString()}개 · 최신순`
              : "최신순"}
          </span>
        </div>
        {query.isPending ? (
          <p
            role="status"
            className="p-12 text-center text-sm text-chat-subtle"
          >
            질문을 불러오는 중…
          </p>
        ) : query.isError ? (
          <div role="alert" className="p-8 text-center">
            <p className="mb-4 text-sm text-red-700">
              {adminErrorMessage(
                query.error,
                "질문 목록을 불러오지 못했습니다.",
              )}
            </p>
            <Button variant="secondary" onClick={() => void query.refetch()}>
              다시 시도
            </Button>
          </div>
        ) : !data?.items.length ? (
          <div className="p-12 text-center">
            <p className="text-sm text-chat-subtle">
              조건에 맞는 추천 질문이 없습니다.
            </p>
            {filters.page > 1 && (
              <Button variant="link" onClick={() => updateFilter({})}>
                첫 페이지로 이동
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {data.items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-4 px-5 py-5 hover:bg-chat-sidebar/50"
              >
                <div className="min-w-0 flex-1 basis-60">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-chat-md px-2 py-1 font-medium ${STATUS_COLORS[item.status]}`}
                    >
                      {STATUS_LABELS[item.status]}
                    </span>
                    <span className="text-chat-subtle">
                      {item.source === "AI" ? "AI 생성" : "관리자 등록"}
                      {" · "}
                      {suggestedSourceLabel(item.sourceProvider)}
                    </span>
                    {item.expired && (
                      <span className="text-red-600">기한 만료</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditor({ id: item.id })}
                    className="text-left text-sm font-semibold break-words text-chat-ink hover:text-chat-brand-strong"
                  >
                    {item.question}
                  </button>
                  {item.noticeTitle && (
                    <p className="mt-1 truncate text-xs text-chat-subtle">
                      출처: {item.noticeTitle}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-chat-subtle">
                    노출 종료:{" "}
                    {item.expiresAt
                      ? displayDate(item.expiresAt)
                      : item.status === "PENDING"
                        ? "승인 시 설정"
                        : "무기한"}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`${item.question} 검수 및 수정`}
                  onClick={() => setEditor({ id: item.id })}
                >
                  검수·수정
                </Button>
              </li>
            ))}
          </ul>
        )}
        {data && data.page.totalPages > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-chat-border px-5 py-4 text-xs text-chat-subtle">
            <span>
              {data.page.number} / {data.page.totalPages} 페이지
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!data.page.hasPrevious || query.isFetching}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: Math.max(1, current.page - 1),
                  }))
                }
                leftIcon={<ChevronLeft className="size-3.5" />}
              >
                이전
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!data.page.hasNext || query.isFetching}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page + 1,
                  }))
                }
                rightIcon={<ChevronRight className="size-3.5" />}
              >
                다음
              </Button>
            </div>
          </div>
        )}
      </section>
      {editor && (
        <QuestionEditor
          key={editor.id ?? "new"}
          id={editor.id}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            setNotice(message);
            setEditor(null);
            setFilters((current) => ({ ...current, page: 1 }));
          }}
        />
      )}
    </ConsolePage>
  );
}

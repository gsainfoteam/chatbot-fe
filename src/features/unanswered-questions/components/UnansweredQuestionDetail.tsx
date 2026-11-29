import type { DocumentStatus, Organization } from "@/api/types";
import { MessageSquareText as MessageSquareTextIcon, X as XIcon } from "lucide-react";
import { Button, Select } from "@/components/common";
import type { UnansweredQuestion } from "../types";
import { formatFileSize, formatQuestionDateTime } from "../utils";
import KnowledgeInjectForm from "./KnowledgeInjectForm";

const DOCUMENT_STATUS_LABEL: Record<DocumentStatus, string> = {
  uploading: "업로드 중",
  queued: "처리 대기 중",
  processing: "처리 중",
  ready: "활성화",
  failed: "처리 실패",
};

interface UnansweredQuestionDetailProps {
  question: UnansweredQuestion | null;
  injecting: boolean;
  resolving: boolean;
  detailLoading: boolean;
  organizations: Organization[];
  organizationId: string;
  organizationsLoading: boolean;
  onOrganizationChange: (organizationId: string) => void;
  onClose: () => void;
  onInjectText: (text: string) => Promise<void>;
  onInjectPdf: (file: File) => Promise<void>;
  onResolve: () => void;
}

function StatusBadge({ status }: { status: UnansweredQuestion["status"] }) {
  if (status === "resolved") {
    return (
      <span className="inline-flex items-center rounded bg-green-50 px-1.5 py-0.5 text-xs font-medium text-green-700">
        해결됨
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800">
      미해결
    </span>
  );
}

export default function UnansweredQuestionDetail({
  question,
  injecting,
  resolving,
  detailLoading,
  organizations,
  organizationId,
  organizationsLoading,
  onOrganizationChange,
  onClose,
  onInjectText,
  onInjectPdf,
  onResolve,
}: UnansweredQuestionDetailProps) {
  if (!question) {
    return (
      <section
        aria-label="질문 상세"
        className="flex h-full min-h-[280px] flex-col items-center justify-center gap-2.5 p-8 text-center"
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-chat-sidebar text-chat-subtle">
          <MessageSquareTextIcon className="size-5" />
        </span>
        <p className="text-sm font-medium text-chat-ink-2">
          선택된 질문이 없습니다
        </p>
        <p className="max-w-xs text-xs leading-5 text-chat-subtle">
          왼쪽 목록에서 질문을 선택하면 상세 내용과 지식 주입 도구를 바로 사용할
          수 있습니다.
        </p>
      </section>
    );
  }

  const knowledge = question.injectedKnowledge;

  return (
    <section
      aria-label="질문 상세"
      className="flex h-full min-h-0 flex-col bg-chat-surface"
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-chat-border px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-chat-ink">질문 상세</h2>
            <StatusBadge status={question.status} />
          </div>
          <p className="mt-1 text-xs text-chat-subtle">
            {formatQuestionDateTime(question.createdAt)}
            {question.occurrenceCount != null
              ? ` · 발생 ${question.occurrenceCount}회`
              : ""}
            {question.widgetKeyName ? ` · ${question.widgetKeyName}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="상세 닫기"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-chat-md text-chat-subtle transition-colors hover:bg-chat-hover hover:text-chat-ink-2"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <div className="rounded-chat-md border border-chat-border/80 bg-chat-sidebar/70 p-3.5">
          <h3 className="text-xs font-semibold text-chat-subtle">질문</h3>
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-chat-ink">
            {question.question}
          </p>
        </div>

        {question.askedAgainAfterResolved && (
          <p className="rounded-chat-md border border-amber-100 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
            해결 이후 같은 질문이 다시 발생했습니다.
          </p>
        )}

        <div className="rounded-chat-md border border-chat-border/80 bg-chat-surface p-3.5">
          <h3 className="text-xs font-semibold text-chat-subtle">최근 답변</h3>
          {detailLoading && question.lastAnswer === undefined ? (
            <div className="mt-2 space-y-2">
              <div className="h-4 w-full animate-pulse rounded-chat-sm bg-chat-hover" />
              <div className="h-4 w-2/3 animate-pulse rounded-chat-sm bg-chat-hover/70" />
            </div>
          ) : question.lastAnswer ? (
            <>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-chat-ink">
                {question.lastAnswer.content}
              </p>
              <p className="mt-2 text-xs text-chat-subtle">
                {formatQuestionDateTime(question.lastAnswer.createdAt)}
              </p>
            </>
          ) : (
            <p className="mt-1.5 text-sm text-chat-subtle">
              저장된 최근 답변이 없습니다.
            </p>
          )}
        </div>

        {question.status === "resolved" ? (
          <div className="rounded-chat-md border border-green-100 bg-green-50 px-4 py-3">
            <p className="text-sm font-medium text-green-800">
              해결된 질문입니다.
            </p>
            {question.resolvedAt && (
              <p className="mt-1 text-xs text-green-700">
                {formatQuestionDateTime(question.resolvedAt)}에 처리됨
              </p>
            )}
            {knowledge?.type === "text" && knowledge.text && (
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-green-900">
                {knowledge.text}
              </p>
            )}
            {knowledge?.type === "pdf" && knowledge.fileName && (
              <p className="mt-3 text-sm text-green-900">
                등록된 PDF: {knowledge.fileName}
                {knowledge.fileSize != null
                  ? ` (${formatFileSize(knowledge.fileSize)})`
                  : ""}
              </p>
            )}
            {knowledge?.documentTitle && (
              <p className="mt-3 text-sm text-green-900">
                문서: {knowledge.documentTitle}
              </p>
            )}
            {knowledge?.documentStatus && (
              <p className="mt-1 text-xs text-green-700">
                문서 상태: {DOCUMENT_STATUS_LABEL[knowledge.documentStatus]}
                {knowledge.documentActive === false
                  ? " · 문서 관리에서 삭제됨"
                  : ""}
              </p>
            )}
          </div>
        ) : (
          <>
            <div>
              <h3 className="mb-3 text-sm font-medium text-chat-ink-2">
                지식 주입
              </h3>
              {organizations.length > 1 && (
                <div className="mb-4">
                  <Select
                    label="등록 조직"
                    ariaLabel="지식 문서를 등록할 조직"
                    value={organizationId}
                    onValueChange={onOrganizationChange}
                    options={organizations.map((organization) => ({
                      value: organization.id,
                      label: organization.name,
                    }))}
                    variant="form"
                    width="full"
                    disabled={organizationsLoading || injecting || resolving}
                    helperText="지식 문서는 선택한 조직에 등록됩니다."
                  />
                </div>
              )}
              <KnowledgeInjectForm
                submitting={injecting}
                disabled={resolving || organizationsLoading}
                onSubmitText={onInjectText}
                onSubmitPdf={onInjectPdf}
              />
            </div>
            <div className="border-t border-chat-border pt-4">
              <Button
                variant="secondary"
                onClick={onResolve}
                disabled={injecting}
                loading={resolving}
                loadingText="처리 중..."
                className="w-full"
              >
                지식 없이 해결됨으로 표시
              </Button>
              <p className="mt-2 text-xs text-chat-subtle">
                지식을 등록하지 않고 이 질문을 목록에서 해결됨으로 옮깁니다.
              </p>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

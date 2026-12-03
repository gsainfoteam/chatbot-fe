import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Sparkles } from "lucide-react";
import { Input, Button, Dialog, Select } from "@/components/common";
import { adminErrorMessage } from "@/api/adminError";
import {
  createAdminSuggestedQuestion,
  getAdminSuggestedQuestion,
  suggestedQuestionKeys,
  updateAdminSuggestedQuestion,
} from "./api";
import { suggestedSourceLabel } from "./sourceLabel";
import type { AdminSuggestedQuestion } from "./types";
import {
  createQuestionPayload,
  displayDate,
  initialQuestionForm,
  safeNoticeUrl,
  STATUS_LABELS,
  updateQuestionPayload,
  type QuestionFormValues,
  type ReviewAction,
} from "./utils";

function QuestionForm({
  item,
  busy,
  error,
  onSave,
  onClose,
}: {
  item?: AdminSuggestedQuestion;
  busy: boolean;
  error: string;
  onSave: (form: QuestionFormValues, action: ReviewAction) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState(() => initialQuestionForm(item));
  const id = useId();
  const noticeUrl = safeNoticeUrl(item?.noticeUrl ?? null);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(form, "save");
  };
  const field = <K extends keyof QuestionFormValues>(
    key: K,
    value: QuestionFormValues[K],
  ) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      closeDisabled={busy}
      title={item ? "추천 질문 검수·수정" : "추천 질문 직접 등록"}
      description="질문과 답변 요청문을 검토하고 노출 기간을 관리하세요."
      icon={<Sparkles className="size-5" />}
      size="lg"
      footer={
        <div className="flex w-full flex-wrap justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {item && item.status !== "REJECTED" && (
              <Button
                variant="dangerLink"
                disabled={busy}
                onClick={() => onSave(form, "reject")}
              >
                거절
              </Button>
            )}
            {item && item.status !== "PENDING" && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => onSave(form, "pending")}
              >
                검수 대기로
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={busy} onClick={onClose}>
              취소
            </Button>
            <Button
              type="submit"
              form={`${id}-form`}
              variant={
                item && item.status !== "APPROVED" ? "secondary" : "primary"
              }
              loading={busy}
              loadingText="저장 중…"
            >
              {item ? "변경사항 저장" : "등록 및 승인"}
            </Button>
            {item && (item.status !== "APPROVED" || item.expired) && (
              <Button disabled={busy} onClick={() => onSave(form, "approve")}>
                승인
              </Button>
            )}
          </div>
        </div>
      }
    >
      <form id={`${id}-form`} onSubmit={submit}>
        {item ? (
          <div className="mb-5 rounded-chat-md bg-chat-sidebar p-4 text-xs leading-5 text-chat-subtle">
            <div className="flex flex-wrap gap-2">
              <span className="font-medium text-chat-ink">
                {item.source === "AI" ? "AI 생성" : "관리자 등록"}
                {" · "}
                {suggestedSourceLabel(item.sourceProvider)}
              </span>
              <span>
                · {STATUS_LABELS[item.status]}
                {item.expired ? " · 기한 만료" : ""}
              </span>
            </div>
            {item.noticeTitle && (
              <p className="mt-2 font-medium text-chat-ink-2">
                {item.noticeTitle}
              </p>
            )}
            {noticeUrl && (
              <a
                href={noticeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-chat-brand-strong underline"
              >
                원문 공지 보기
                <ExternalLink className="size-3" />
              </a>
            )}
            <p className="mt-2">등록: {displayDate(item.createdAt)}</p>
            {item.reviewedAt && (
              <p>최근 검수: {displayDate(item.reviewedAt)}</p>
            )}
          </div>
        ) : (
          <p className="mb-5 rounded-chat-md bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            직접 등록한 질문은 즉시 승인되어 추천 질문으로 노출될 수 있습니다.
            질문 내용과 노출 기간을 확인해주세요.
          </p>
        )}
        <fieldset disabled={busy} className="space-y-5 disabled:opacity-60">
          <div>
            <label
              htmlFor={`${id}-question`}
              className="text-sm font-medium text-chat-ink"
            >
              표시할 질문
            </label>
            <Input
              id={`${id}-question`}
              className="mt-2"
              value={form.question}
              onChange={(event) => field("question", event.target.value)}
              maxLength={100}
              required
              placeholder="예: 국가장학금은 언제까지 신청하나요?"
            />
            <p className="mt-1 text-right text-xs text-chat-subtle">
              {form.question.length}/100
            </p>
          </div>
          <div>
            <label
              htmlFor={`${id}-prompt`}
              className="text-sm font-medium text-chat-ink"
            >
              답변 요청문{" "}
              <span className="font-normal text-chat-subtle">(선택)</span>
            </label>
            <textarea
              id={`${id}-prompt`}
              className="mt-2 min-h-28 w-full resize-y rounded-chat-md border border-chat-border bg-chat-surface px-3 py-2.5 text-sm text-chat-ink outline-none placeholder:text-chat-subtle focus:border-chat-brand focus:ring-2 focus:ring-chat-brand/20"
              value={form.prompt}
              onChange={(event) => field("prompt", event.target.value)}
              maxLength={4000}
              placeholder="질문을 눌렀을 때 챗봇에 전달할 요청을 입력하세요."
            />
            <div className="mt-1 flex justify-between gap-3 text-xs text-chat-subtle">
              <span>비워두면 표시할 질문을 그대로 전달합니다.</span>
              <span className="shrink-0">{form.prompt.length}/4,000</span>
            </div>
          </div>
          <Select
            label="노출 기간"
            value={form.expiryMode}
            onValueChange={(value) =>
              field("expiryMode", value as QuestionFormValues["expiryMode"])
            }
            width="full"
            disabled={busy}
            options={[
              {
                value: "unselected",
                label: "노출 기간을 선택해주세요",
                disabled: true,
              },
              { value: "date", label: "종료 일시 지정" },
              { value: "none", label: "무기한" },
            ]}
          />
          {form.expiryMode === "date" && (
            <label className="block text-sm font-medium text-chat-ink">
              노출 종료 일시{" "}
              <span className="text-xs font-normal text-chat-subtle">
                ({timezone})
              </span>
              <Input
                className="mt-2"
                type="datetime-local"
                step="1"
                value={form.expiresAt}
                onChange={(event) => field("expiresAt", event.target.value)}
              />
            </label>
          )}
          {form.expiryMode === "unselected" && (
            <p className="text-xs text-chat-subtle">
              승인하려면 종료 일시 또는 무기한을 선택해주세요.
            </p>
          )}
        </fieldset>
        {error && (
          <p
            role="alert"
            className="mt-5 whitespace-pre-line rounded-chat-md border border-red-100 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}

export default function QuestionEditor({
  id,
  onClose,
  onSaved,
}: {
  id: string | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: suggestedQuestionKeys.detail(id ?? "new"),
    queryFn: ({ signal }) => getAdminSuggestedQuestion(id!, signal),
    enabled: id !== null,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const mutation = useMutation({
    mutationFn: ({
      form,
      action,
    }: {
      form: QuestionFormValues;
      action: ReviewAction;
    }) => {
      if (id) {
        if (!detail.data)
          throw new Error("질문 상세 정보를 먼저 불러와주세요.");
        return updateAdminSuggestedQuestion(
          id,
          updateQuestionPayload(form, detail.data, action),
        );
      }
      return createAdminSuggestedQuestion(createQuestionPayload(form));
    },
    onSuccess: (updated, { action }) => {
      queryClient.setQueryData(
        suggestedQuestionKeys.detail(updated.id),
        updated,
      );
      void queryClient.invalidateQueries({
        queryKey: suggestedQuestionKeys.all,
      });
      const message = !id
        ? "질문을 등록하고 승인했습니다."
        : action === "approve"
          ? "질문을 승인했습니다."
          : action === "reject"
            ? "질문을 거절했습니다."
            : action === "pending"
              ? "질문을 검수 대기로 변경했습니다."
              : "질문을 수정했습니다.";
      onSaved(message);
    },
  });
  if (!id || (!detail.isPending && !detail.isFetching && !detail.isError)) {
    return (
      <QuestionForm
        key={detail.data?.id ?? "new"}
        item={id ? detail.data : undefined}
        busy={mutation.isPending}
        error={
          mutation.error
            ? adminErrorMessage(mutation.error, "질문을 저장하지 못했습니다.")
            : ""
        }
        onSave={(form, action) => {
          if (!mutation.isPending) mutation.mutate({ form, action });
        }}
        onClose={onClose}
      />
    );
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="추천 질문 검수·수정"
      description="질문과 답변 요청문을 검토하고 노출 기간을 관리하세요."
      icon={<Sparkles className="size-5" />}
      size="lg"
    >
      {detail.isError ? (
        <div role="alert">
          <p className="mb-4 text-sm text-destructive">
            {adminErrorMessage(detail.error)}
          </p>
          <Button variant="secondary" onClick={() => void detail.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <p role="status" className="py-10 text-center text-sm text-chat-subtle">
          질문을 불러오는 중…
        </p>
      )}
    </Dialog>
  );
}

import { ConsolePage, ConsolePageHeader } from "@/features/console/ConsolePage";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gauge, Info, LockKeyhole } from "lucide-react";
import { Input, Button, ConfirmDialog, Select } from "@/components/common";
import { getWidgetKeys } from "@/api/widgetKeys";
import { adminErrorMessage } from "@/api/adminError";
import type { WidgetKeyResponse } from "@/api/types";
import { saveQuestionLimit } from "./api";
import {
  formatQuestionLimit,
  parseQuestionLimit,
  windowInput,
  type QuestionLimit,
  type WindowUnit,
} from "./utils";

function LimitEditor({
  widget,
  onSaved,
}: {
  widget: WidgetKeyResponse;
  onSaved: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const saved = widget.questionLimit;
  const initialWindow = windowInput(saved?.windowSeconds ?? 86400);
  const [enabled, setEnabled] = useState(!!saved);
  const [questions, setQuestions] = useState(String(saved?.maxQuestions ?? 20));
  const [window, setWindow] = useState(initialWindow.value);
  const [unit, setUnit] = useState<WindowUnit>(initialWindow.unit);
  const [error, setError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const editable =
    widget.secretKey !== "***" &&
    widget.status === "ACTIVE" &&
    saved !== undefined;
  const mutation = useMutation({
    mutationFn: (limit: QuestionLimit | null) =>
      saveQuestionLimit(widget.id, limit),
    onSuccess: (updated) => {
      queryClient.setQueryData<WidgetKeyResponse[]>(["widgetKeys"], (keys) =>
        keys?.map((key) => (key.id === updated.id ? updated : key)),
      );
      void queryClient.invalidateQueries({ queryKey: ["widgetKeys"] });
      onSaved(
        `‘${widget.name}’의 질문 한도를 ${updated.questionLimit ? "저장했습니다." : "해제했습니다."}`,
      );
    },
  });

  const persist = async (limit: QuestionLimit | null) => {
    try {
      await mutation.mutateAsync(limit);
    } catch (err) {
      throw new Error(
        adminErrorMessage(err, "질문 한도를 저장하지 못했습니다."),
      );
    }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editable || mutation.isPending) return;
    setError("");
    if (!enabled && saved) {
      setConfirmRemove(true);
      return;
    }
    if (!enabled) return;
    try {
      await persist(parseQuestionLimit(questions, window, unit));
    } catch (err) {
      setError(adminErrorMessage(err));
    }
  };

  return (
    <div className="rounded-chat-lg border border-chat-border bg-chat-surface">
      <div className="border-b border-chat-border p-6">
        <div className="flex items-center gap-2 text-sm font-medium text-chat-subtle">
          <Gauge className="size-4" />
          현재 적용 중인 한도
        </div>
        <p className="mt-3 text-xl font-semibold text-chat-ink">
          {saved === undefined
            ? "설정 정보를 확인할 수 없습니다"
            : formatQuestionLimit(saved)}
        </p>
        <p className="mt-2 text-xs text-chat-subtle">
          저장한 설정은 이후 질문 요청부터 적용됩니다.
        </p>
      </div>
      {!editable && (
        <p
          role="status"
          className="mx-6 mt-6 flex items-start gap-2 rounded-chat-md bg-chat-sidebar p-4 text-sm text-chat-muted"
        >
          <LockKeyhole className="mt-0.5 size-4 shrink-0" />
          {widget.secretKey === "***"
            ? "공유받은 위젯입니다. 한도는 키 소유자만 변경할 수 있습니다."
            : widget.status !== "ACTIVE"
              ? "폐기된 위젯의 한도는 변경할 수 없습니다."
              : "서버에서 한도 정보를 제공하지 않았습니다. 서버 배포 상태를 확인해주세요."}
        </p>
      )}
      <form onSubmit={submit} className="p-6">
        <fieldset
          disabled={!editable || mutation.isPending}
          className="space-y-6 disabled:opacity-60"
        >
          <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-chat-ink">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              className="size-4 accent-chat-brand"
            />
            사용자별 질문 수 제한
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block text-sm font-medium text-chat-ink-2">
              허용 질문 수
              <Input
                className="mt-2"
                type="number"
                min="1"
                max="10000"
                step="1"
                required={enabled}
                disabled={!enabled}
                value={questions}
                onChange={(event) => setQuestions(event.target.value)}
              />
              <span className="mt-2 block text-xs font-normal text-chat-subtle">
                사용자 1명당 1~10,000개
              </span>
            </label>
            <div>
              <div className="flex items-end gap-2">
                <label className="min-w-0 flex-1 text-sm font-medium text-chat-ink-2">
                  집계 기간
                  <Input
                    className="mt-2"
                    type="number"
                    min="1"
                    step="1"
                    required={enabled}
                    disabled={!enabled}
                    value={window}
                    onChange={(event) => setWindow(event.target.value)}
                  />
                </label>
                <Select
                  ariaLabel="기간 단위"
                  value={unit}
                  onValueChange={(value) => setUnit(value as WindowUnit)}
                  disabled={!enabled}
                  width="sm"
                  options={[
                    { value: "seconds", label: "초" },
                    { value: "minutes", label: "분" },
                    { value: "hours", label: "시간" },
                    { value: "days", label: "일" },
                  ]}
                />
              </div>
              <p className="mt-2 text-xs text-chat-subtle">
                최소 1분 ~ 최대 30일
              </p>
            </div>
          </div>
        </fieldset>
        {error && (
          <p
            role="alert"
            className="mt-5 whitespace-pre-line rounded-chat-md bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end border-t border-chat-border pt-5">
          <Button
            type="submit"
            disabled={!editable || (!enabled && !saved)}
            loading={mutation.isPending}
            loadingText="저장 중…"
          >
            {enabled ? "한도 저장" : "한도 해제"}
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="질문 한도를 해제할까요?"
        description={`‘${widget.name}’에서 사용자별 질문 수 제한이 사라집니다.`}
        confirmLabel="한도 해제"
        onConfirm={() => persist(null)}
      />
    </div>
  );
}

export default function WidgetLimitsPage() {
  const [selectedId, setSelectedId] = useState("");
  const [notice, setNotice] = useState("");
  const query = useQuery({
    queryKey: ["widgetKeys"],
    queryFn: getWidgetKeys,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const keys = query.data ?? [];
  const selected = keys.find((key) => key.id === selectedId) ?? keys[0];

  return (
    <ConsolePage>
      <ConsolePageHeader
        title="위젯별 한도 설정"
        description="위젯을 사용하는 한 사람이 일정 기간 동안 보낼 수 있는 질문 수를 설정하세요."
      />
      {notice && (
        <p
          role="status"
          className="mt-6 rounded-chat-md border border-green-100 bg-green-50 p-4 text-sm text-green-800"
        >
          {notice}
        </p>
      )}
      <div className="max-w-3xl space-y-6">
        {query.isPending ? (
          <p role="status" className="py-10 text-sm text-chat-subtle">
            위젯을 불러오는 중…
          </p>
        ) : query.isError ? (
          <div
            role="alert"
            className="rounded-chat-lg border border-red-100 bg-red-50 p-5"
          >
            <p className="mb-3 text-sm text-red-700">
              {adminErrorMessage(query.error)}
            </p>
            <Button variant="secondary" onClick={() => void query.refetch()}>
              다시 시도
            </Button>
          </div>
        ) : !selected ? (
          <div className="rounded-chat-lg border border-chat-border p-10 text-center">
            <p className="mb-3 text-sm text-chat-subtle">
              등록된 위젯이 없습니다.
            </p>
            <Link
              to="/keys"
              className="text-sm font-medium text-chat-brand-strong underline"
            >
              위젯 키 발급하기
            </Link>
          </div>
        ) : (
          <>
            <Select
              label="위젯 선택"
              value={selected.id}
              onValueChange={(id) => {
                setSelectedId(id);
                setNotice("");
              }}
              width="full"
              options={keys.map((key) => ({
                value: key.id,
                label: `${key.name}${key.secretKey === "***" ? " (공유받음)" : ""}${key.status === "REVOKED" ? " (폐기됨)" : ""}`,
              }))}
            />
            <LimitEditor
              key={`${selected.id}:${JSON.stringify(selected.questionLimit)}`}
              widget={selected}
              onSaved={setNotice}
            />
            <div className="flex gap-3 rounded-chat-lg bg-chat-sidebar p-5 text-sm leading-6 text-chat-muted">
              <Info className="mt-1 size-4 shrink-0" />
              <div>
                <p className="font-medium text-chat-ink">
                  최근 기간을 기준으로 계산합니다
                </p>
                <p className="mt-1">
                  예를 들어 1일에 20개로 설정하면 최근 24시간의 질문을 셉니다.
                  한도에 도달한 사용자는 이전 질문이 집계 기간을 벗어난 뒤 다시
                  질문할 수 있습니다.
                </p>
                <p className="mt-2 text-xs text-chat-subtle">
                  같은 사용자 식별자로 발급한 세션은 함께 집계됩니다. 식별자가
                  없는 경우 세션별로 집계됩니다.
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </ConsolePage>
  );
}

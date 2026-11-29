import {
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from "react";
import { ArrowUp, Paperclip, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/common";
import { PRIMARY_BORDER_CLASS } from "./borderStyles";

export interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  /** 답변 생성 중이면 전송 버튼이 중지 버튼으로 바뀝니다 */
  streaming?: boolean;
  onStop?: () => void;
  disabled?: boolean;
  placeholder: string;
  ariaLabel: string;
  autoFocus?: boolean;
  className?: string;
}

const MAX_TEXTAREA_HEIGHT = 200;

/**
 * 내용에 맞춰 입력란 높이 조절 (최대 200px).
 * 비어 있으면 rows 기본 높이로 둔다: 빈 입력란의 scrollHeight에는 placeholder 줄바꿈이 들어가서,
 * 좁은 화면에서 재면 placeholder 때문에 높이가 커진 채 남는다.
 */
function fitHeight(el: HTMLTextAreaElement): void {
  if (!el.value) {
    el.style.height = "";
    return;
  }
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
}

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";

/**
 * 입력란에 포커스가 있으면 둥근 입력창 둘레에 2px 링 (예전 홈 입력창과 같은 모양, 버튼 포커스에는 반응하지 않음).
 * 색은 브랜드색에 회색(chat-subtle)을 35% 섞어 채도를 낮췄다
 */
const TEXTAREA_FOCUS_RING =
  "has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-[color-mix(in_oklab,var(--chat-brand)_65%,var(--chat-subtle))]";

/**
 * 질문 입력창. 홈과 대화 화면이 같은 모양(예전 홈 입력창 디자인 + 그림자)을 씁니다. Enter 전송 / Shift+Enter 줄바꿈, 한글 조합 중 Enter 무시.
 * 파일 첨부 버튼은 시안에 있지만 위젯 API에 업로드가 없어 비활성 상태로 둡니다
 * (HANDOFF.md "구현 메모" 참고).
 */
export default function Composer({
  value,
  onChange,
  onSubmit,
  streaming = false,
  onStop,
  disabled = false,
  placeholder,
  ariaLabel,
  autoFocus = false,
  className,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isComposingRef = useRef(false);
  const canSend = value.trim().length > 0 && !streaming && !disabled;

  // 내용에 맞춰 높이 자동 조절 (최대 200px)
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (el) fitHeight(el);
  }, [value]);

  // 폭이 바뀌면(창 크기 조절·사이드바 여닫기) 줄바꿈이 달라지므로 높이를 다시 맞춘다.
  // 높이를 바꿔도 관찰이 다시 불리므로, 폭이 실제로 바뀐 경우에만 계산한다
  useEffect(() => {
    const el = textareaRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === lastWidth) return;
      lastWidth = el.clientWidth;
      fitHeight(el);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (isComposingRef.current || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (canSend) onSubmit();
  };

  const textarea = (
    <textarea
      ref={textareaRef}
      rows={2}
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onCompositionStart={() => {
        isComposingRef.current = true;
      }}
      onCompositionEnd={() => {
        // 조합 종료 직후의 Enter를 전송으로 오인하지 않도록 한 틱 늦춘다
        setTimeout(() => {
          isComposingRef.current = false;
        }, 0);
      }}
      onKeyDown={handleKeyDown}
      className="min-w-0 resize-none border-0 bg-transparent text-base leading-[1.6] text-chat-ink outline-none placeholder:text-chat-subtle disabled:cursor-not-allowed"
    />
  );

  const attachButton = (
    <Tooltip content="파일 첨부는 준비 중이에요" className="font-chat">
      <button
        type="button"
        aria-label="파일 첨부"
        aria-disabled="true"
        className={cn(
          "flex size-10 shrink-0 cursor-not-allowed items-center justify-center rounded-full text-chat-muted opacity-50",
          FOCUS_RING,
        )}
      >
        <Paperclip className="size-5" strokeWidth={1.8} aria-hidden="true" />
      </button>
    </Tooltip>
  );

  const actionButton = streaming ? (
    <button
      type="button"
      onClick={onStop}
      aria-label="응답 중지"
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-full bg-chat-brand text-chat-on-brand transition-colors hover:bg-chat-brand-strong",
        FOCUS_RING,
      )}
    >
      <Square className="size-4 fill-current" aria-hidden="true" />
    </button>
  ) : (
    <button
      type="submit"
      disabled={!canSend}
      aria-label="보내기"
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-full bg-chat-brand text-chat-on-brand transition-colors hover:bg-chat-brand-strong disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-chat-brand",
        FOCUS_RING,
      )}
    >
      <ArrowUp className="size-5" strokeWidth={2.2} aria-hidden="true" />
    </button>
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSend) onSubmit();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        // 예전 홈 입력창(f86537a) 모양: radius 26, 1px 회색 테두리, 브랜드 그림자, 포커스 시 2px 링
        "flex w-full max-w-[832px] flex-col gap-2.5 rounded-chat-xl bg-chat-surface px-[22px] pt-[18px] pr-[18px] pb-3 shadow-chat-composer",
        PRIMARY_BORDER_CLASS,
        TEXTAREA_FOCUS_RING,
        className,
      )}
    >
      {textarea}
      <div className="flex items-center justify-between gap-3">
        {attachButton}
        {actionButton}
      </div>
    </form>
  );
}

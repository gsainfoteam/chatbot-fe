import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ArrowUp, Paperclip, Square, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MAX_IMAGE_ATTACHMENTS,
  imageValidationErrorMessage,
  revokeAttachmentUrls,
  validateImageFile,
  type ChatImageAttachment,
  type ImageValidationError,
} from "../imageAttachments";
import { PRIMARY_BORDER_CLASS } from "./borderStyles";
import ImageLightbox from "./ImageLightbox";

export interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  /**
   * 전송. 첨부가 있으면 그 배열을 넘긴다.
   * true를 돌려주면 입력창의 첨부를 비운다. 미리보기 URL은 메시지 쪽이 이어서 쓴다.
   */
  onSubmit: (images: ChatImageAttachment[]) => boolean;
  /** 답변 생성 중이면 전송 버튼이 중지 버튼으로 바뀝니다 */
  streaming?: boolean;
  onStop?: () => void;
  disabled?: boolean;
  placeholder: string;
  ariaLabel: string;
  autoFocus?: boolean;
  /** 바뀌면 입력창에 다시 포커스. 새 질문 버튼이 올립니다 */
  focusToken?: number;
  /** 홈은 넓은 입력창, 대화 중에는 한 줄 배치에서 내용에 따라 확장합니다. */
  variant?: "home" | "inline";
  className?: string;
}

const MAX_TEXTAREA_HEIGHT = 200;
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";

/**
 * 내용에 맞춰 입력란 높이 조절 (최대 200px).
 * 비어 있으면 rows 기본 높이로 둔다: 빈 입력란의 scrollHeight에는 placeholder 줄바꿈이 들어가서,
 * 좁은 화면에서 재면 placeholder 때문에 높이가 커진 채 남는다.
 */
function focusComposerInput(el: HTMLTextAreaElement | null) {
  if (!el?.isConnected || el.disabled) return;
  el.focus({ preventScroll: true });
}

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
 * 입력 중 표시: 공용 Input(문서 검색 등)과 같은 포커스 모양.
 * 테두리를 브랜드색으로 바꾸고 바깥에 2px 반투명(20%) 브랜드 링을 둔다 (버튼 포커스에는 반응하지 않음)
 */
const TEXTAREA_FOCUS_RING =
  "transition-[border-color,box-shadow] has-[textarea:focus]:border-chat-brand has-[textarea:focus]:ring-2 has-[textarea:focus]:ring-chat-brand/20";

function isImageCandidate(file: File): boolean {
  return (
    file.type === "image/jpeg" ||
    file.type === "image/png" ||
    file.type === "image/webp" ||
    file.type === "image/gif" ||
    file.type === "" ||
    /\.(jpe?g|png|webp|gif)$/i.test(file.name)
  );
}

/**
 * 질문 입력창. 홈은 넓은 입력창, 후속 질문은 첨부·텍스트·전송 버튼을 한 줄에 배치합니다.
 * Enter 전송 / Shift+Enter 줄바꿈, 한글 조합 중 Enter 무시.
 * 이미지는 JPEG·PNG·WebP 정적 파일만, 최대 3장·장당 10MB. 질문 없이 이미지만 보내도 됩니다.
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
  focusToken = 0,
  variant = "home",
  className,
}: ComposerProps) {
  const inline = variant === "inline";
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);
  const [attachments, setAttachments] = useState<ChatImageAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState<ChatImageAttachment | null>(null);
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;

  const canSend =
    (value.trim().length > 0 || attachments.length > 0) &&
    !streaming &&
    !disabled &&
    !picking;
  const attachDisabled =
    streaming || disabled || picking || attachments.length >= MAX_IMAGE_ATTACHMENTS;

  // 보내지 않고 입력창이 사라지면 미리보기 URL을 정리한다.
  // 전송에 성공한 첨부는 ref를 비운 뒤라 여기서 해제되지 않는다.
  useEffect(() => {
    return () => {
      revokeAttachmentUrls(attachmentsRef.current);
    };
  }, []);

  const addImageFiles = useCallback(
    async (incoming: FileList | File[]) => {
      if (streaming || disabled) return;
      const files = Array.from(incoming).filter(isImageCandidate);
      if (files.length === 0) return;

      const remaining = MAX_IMAGE_ATTACHMENTS - attachmentsRef.current.length;
      if (remaining <= 0) {
        setAttachmentError(imageValidationErrorMessage("maxCount"));
        return;
      }

      setPicking(true);
      setAttachmentError(null);
      let overflowed = false;
      let firstError: Exclude<ImageValidationError, "maxCount"> | null = null;
      const added: ChatImageAttachment[] = [];

      try {
        for (const file of files) {
          if (added.length >= remaining) {
            overflowed = true;
            break;
          }
          const result = await validateImageFile(file);
          if (result.attachment) {
            added.push(result.attachment);
          } else if (result.error) {
            firstError ??= result.error;
          }
        }
      } finally {
        setPicking(false);
      }

      if (added.length > 0) {
        setAttachments((prev) => {
          const slotsLeft = Math.max(0, MAX_IMAGE_ATTACHMENTS - prev.length);
          const accepted = added.slice(0, slotsLeft);
          const dropped = added.slice(slotsLeft);
          if (dropped.length > 0) {
            overflowed = true;
            revokeAttachmentUrls(dropped);
          }
          return accepted.length > 0 ? [...prev, ...accepted] : prev;
        });
      }

      if (firstError) {
        setAttachmentError(imageValidationErrorMessage(firstError));
      } else if (overflowed) {
        setAttachmentError(imageValidationErrorMessage("maxCount"));
      }
    },
    [disabled, streaming],
  );

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) revokeAttachmentUrls([target]);
      return prev.filter((item) => item.id !== id);
    });
    setPreview((current) => (current?.id === id ? null : current));
    setAttachmentError(null);
  };

  // 내용에 맞춰 높이 자동 조절 (최대 200px)
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (el) fitHeight(el);
  }, [value, inline]);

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

  // 홈에 들어올 때, 그리고 새 질문을 눌렀을 때 입력창에 포커스.
  // 모바일 드로어는 닫히는 효과에서 메뉴 버튼으로 포커스를 되돌리므로,
  // 그 효과보다 뒤에 예약된 마이크로태스크에서 입력창으로 옮긴다.
  useEffect(() => {
    if (!autoFocus) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) focusComposerInput(textareaRef.current);
    });
    return () => {
      cancelled = true;
    };
  }, [autoFocus, focusToken]);

  const submit = () => {
    if (!canSend) return;
    const pending = attachmentsRef.current;
    const accepted = onSubmit(pending);
    if (!accepted) return;
    attachmentsRef.current = [];
    setAttachments([]);
    setAttachmentError(null);
    setPreview(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (isComposingRef.current || e.nativeEvent.isComposing) return;
    e.preventDefault();
    submit();
  };

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.files);
    if (files.length === 0) return;
    event.preventDefault();
    void addImageFiles(files);
  };

  const handleDragOver = (event: DragEvent<HTMLFormElement>) => {
    if (![...event.dataTransfer.types].includes("Files")) return;
    event.preventDefault();
    setDragOver(true);
  };

  const handleDrop = (event: DragEvent<HTMLFormElement>) => {
    setDragOver(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length === 0) return;
    event.preventDefault();
    void addImageFiles(files);
  };

  const textarea = (
    <textarea
      ref={textareaRef}
      rows={inline ? 1 : 2}
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onPaste={handlePaste}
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
      className={cn(
        "min-w-0 resize-none border-0 bg-transparent text-base leading-[1.6] text-chat-ink outline-none placeholder:text-chat-subtle disabled:cursor-not-allowed",
        inline && "flex-1",
      )}
    />
  );

  const attachButton = (
    <button
      type="button"
      aria-label="이미지 첨부"
      disabled={attachDisabled}
      onClick={() => fileInputRef.current?.click()}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full text-chat-muted transition-colors hover:bg-chat-hover disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent",
        FOCUS_RING,
      )}
    >
      <Paperclip className="size-5" strokeWidth={1.8} aria-hidden="true" />
    </button>
  );

  const actionButton = streaming ? (
    <button
      type="button"
      onClick={onStop}
      aria-label="응답 중지"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-chat-brand text-chat-on-brand transition-colors hover:bg-chat-brand-strong",
        inline ? "size-10" : "size-11",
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
        "flex shrink-0 items-center justify-center rounded-full bg-chat-brand text-chat-on-brand transition-colors hover:bg-chat-brand-strong disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-chat-brand",
        inline ? "size-10" : "size-11",
        FOCUS_RING,
      )}
    >
      <ArrowUp className="size-5" strokeWidth={2.2} aria-hidden="true" />
    </button>
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  return (
    <div className={cn("flex w-full max-w-[832px] flex-col gap-2", className)}>
      {attachmentError ? (
        <p role="alert" className="px-1 text-sm text-destructive">
          {attachmentError}
        </p>
      ) : null}
      <form
        onSubmit={handleSubmit}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={cn(
          // 예전 홈 입력창(f86537a) 모양: radius 26, 1px 회색 테두리, 브랜드 그림자, 포커스 시 2px 링
          "flex w-full flex-col gap-2.5 bg-chat-surface shadow-chat-composer",
          // 한 줄(58px)은 캡슐 형태로, 첨부·여러 줄로 높아져도 반경은 29px까지만 유지한다.
          inline
            ? "rounded-[29px] p-2"
            : "rounded-chat-xl px-[22px] pt-[18px] pr-[18px] pb-3",
          PRIMARY_BORDER_CLASS,
          TEXTAREA_FOCUS_RING,
          dragOver && "ring-2 ring-chat-brand",
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={IMAGE_ACCEPT}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const files = event.target.files;
            if (files) void addImageFiles(files);
            event.target.value = "";
          }}
        />
        {attachments.length > 0 ? (
          <ul className={cn("flex flex-wrap gap-2", inline && "px-2 pt-2")}>
            {attachments.map((image) => (
              <li key={image.id} className="relative">
                <button
                  type="button"
                  onClick={() => setPreview(image)}
                  aria-label={`${image.name} 크게 보기`}
                  className="block size-[60px] overflow-hidden rounded-chat-md border border-chat-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand"
                >
                  <img
                    src={image.previewUrl}
                    alt={image.name}
                    className="size-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => removeAttachment(image.id)}
                  aria-label={`${image.name} 제거`}
                  className={cn(
                    "absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border border-chat-border bg-chat-surface text-chat-ink-2 shadow-sm hover:bg-chat-hover",
                    FOCUS_RING,
                  )}
                >
                  <X className="size-3" strokeWidth={2.2} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {inline ? (
          <div className="flex min-w-0 items-center gap-2">
            {attachButton}
            {textarea}
            {actionButton}
          </div>
        ) : (
          <>
            {textarea}
            <div className="flex items-center justify-between gap-3">
              {attachButton}
              {actionButton}
            </div>
          </>
        )}
      </form>
      {preview ? (
        <ImageLightbox
          src={preview.previewUrl}
          alt={preview.name}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </div>
  );
}

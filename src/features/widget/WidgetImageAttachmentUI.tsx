import { useEffect } from "react";
import { PhotoIcon, XIcon } from "@/components/Icons";
import type { WidgetImageAttachment } from "./imageAttachments";

/** 첨부 검증/제한 오류 인라인 배너 (QuestionLimitNotice와 같은 팔레트) */
export function AttachmentErrorBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-2 rounded-[10px] px-2.5 py-1.5 text-xs leading-snug"
      style={{
        backgroundColor: "#fee2e2",
        color: "#7f1d1d",
        border: "1px solid #fecaca",
      }}
    >
      <span className="min-w-0 flex-1">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="안내 닫기"
        title="안내 닫기"
        className="w-5 h-5 shrink-0 flex items-center justify-center rounded-full hover:bg-red-200/70 transition cursor-pointer"
      >
        <XIcon className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/** 전송 대기 중인 첨부 이미지 썸네일 행 */
export function AttachmentPreviewStrip({
  attachments,
  onRemove,
  onPreview,
}: {
  attachments: WidgetImageAttachment[];
  onRemove: (id: string) => void;
  onPreview: (attachment: WidgetImageAttachment) => void;
}) {
  if (attachments.length === 0) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
      {attachments.map((attachment) => (
        <div
          key={attachment.id}
          className="relative w-[60px] h-[60px] shrink-0 rounded-[10px] border overflow-hidden"
          style={{
            borderColor: "var(--color-border, #e2e8f0)",
            backgroundColor: "var(--color-background, #f8fafc)",
          }}
        >
          <button
            type="button"
            onClick={() => onPreview(attachment)}
            className="w-full h-full block cursor-pointer focus:outline-none"
            aria-label={`${attachment.name} 크게 보기`}
          >
            <img
              src={attachment.previewUrl}
              alt={attachment.name}
              className="w-full h-full object-cover"
            />
          </button>
          <button
            type="button"
            onClick={() => onRemove(attachment.id)}
            aria-label="이미지 제거"
            title="이미지 제거"
            className="absolute top-[3px] right-[3px] w-[18px] h-[18px] rounded-full flex items-center justify-center text-white transition hover:scale-105 active:scale-90 cursor-pointer"
            style={{ backgroundColor: "rgba(15, 23, 42, 0.74)" }}
          >
            <XIcon className="w-3 h-3" />
          </button>
        </div>
      ))}
    </div>
  );
}

/** 사용자 말풍선 내부 첨부 이미지 목록 (클릭 시 확대 보기) */
export function UserMessageImages({
  images,
  imageCount,
  onPreview,
}: {
  images?: WidgetImageAttachment[];
  imageCount?: number;
  onPreview: (attachment: WidgetImageAttachment) => void;
}) {
  if (images && images.length > 0) {
    if (images.length === 1) {
      const image = images[0];
      return (
        <button
          type="button"
          onClick={() => onPreview(image)}
          aria-label="첨부 이미지 크게 보기"
          className="block rounded-[10px] border overflow-hidden cursor-pointer transition active:scale-[0.98]"
          style={{ borderColor: "var(--color-border, #e2e8f0)" }}
        >
          <img
            src={image.previewUrl}
            alt={image.name}
            className="block max-w-[220px] max-h-[220px] object-cover"
          />
        </button>
      );
    }

    return (
      <div className="flex flex-wrap gap-1.5">
        {images.map((image) => (
          <button
            key={image.id}
            type="button"
            onClick={() => onPreview(image)}
            aria-label="첨부 이미지 크게 보기"
            className="w-[76px] h-[76px] rounded-[10px] border overflow-hidden cursor-pointer transition active:scale-[0.97]"
            style={{ borderColor: "var(--color-border, #e2e8f0)" }}
          >
            <img
              src={image.previewUrl}
              alt={image.name}
              className="w-full h-full object-cover"
            />
          </button>
        ))}
      </div>
    );
  }

  // 새로고침 후 서버 이력에서 복원된 이미지 메시지 (원본 바이트는 서버에 저장되지 않음)
  if (imageCount && imageCount > 0) {
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs"
        style={{
          borderColor: "var(--color-border, #e2e8f0)",
          backgroundColor: "var(--color-background, #ffffff)",
          color: "var(--color-text-secondary, #64748b)",
        }}
      >
        <PhotoIcon className="w-3.5 h-3.5 shrink-0" />
        <span>첨부 이미지 {imageCount}장</span>
      </div>
    );
  }

  return null;
}

/** 첨부 이미지 확대 오버레이 */
export function ImagePreviewLightbox({
  attachment,
  onClose,
}: {
  attachment: WidgetImageAttachment;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="첨부 이미지 크게 보기"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: "rgba(0, 0, 0, 0.68)",
        backdropFilter: "blur(4px)",
      }}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="닫기"
        title="닫기"
        className="absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center text-white transition hover:opacity-90 active:scale-95 cursor-pointer"
        style={{ backgroundColor: "rgba(15, 23, 42, 0.65)" }}
      >
        <XIcon className="w-5 h-5" />
      </button>
      <img
        src={attachment.previewUrl}
        alt={attachment.name}
        onClick={(e) => e.stopPropagation()}
        className="max-w-full max-h-full rounded-[14px] object-contain shadow-2xl"
      />
    </div>
  );
}

import { useState } from "react";
import { ImageIcon } from "lucide-react";
import type { ChatMessageImage, ThreadMessage } from "../types";
import ImageLightbox from "./ImageLightbox";

interface UserMessageProps {
  message: ThreadMessage;
}

/**
 * 위젯 사용자 말풍선: 옅은 브랜드 배경·테두리, 16px 모서리, 내용에 맞춘 폭.
 * 긴 URL처럼 띄어쓰기 없는 텍스트도 컬럼을 넘지 않도록 wrap-anywhere + 폭 상한 100%.
 * 새로고침 후 IndexedDB에서 복원한 미리보기와, 저장·복원 실패 상태를 함께 표시합니다.
 */
export default function UserMessage({ message }: UserMessageProps) {
  const images = message.images ?? [];
  const hasText = message.text.trim().length > 0;
  const [preview, setPreview] = useState<ChatMessageImage | null>(null);

  return (
    <div className="flex max-w-[85%] flex-col items-end gap-2 self-end">
      {images.length > 0 ? (
        <div className="flex flex-wrap justify-end gap-2">
          {images.map((image) => image.previewUrl ? (
            <button
              key={image.id}
              type="button"
              onClick={() => setPreview(image)}
              aria-label={`${image.name} 크게 보기`}
              className="size-[76px] overflow-hidden rounded-chat-md border border-chat-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand"
            >
              <img
                src={image.previewUrl}
                alt={image.name}
                className="size-full object-cover"
              />
            </button>
          ) : (
            <div key={image.id} title={image.name} className="flex size-[76px] flex-col items-center justify-center gap-1 rounded-chat-md border border-chat-border bg-chat-hover px-1 text-center text-[10px] text-chat-muted">
              <ImageIcon className="size-5" aria-hidden="true" />
              <span className="max-w-full truncate">{image.name}</span>
              <span>{image.storageStatus === "loading" ? "불러오는 중" : "이미지 없음"}</span>
            </div>
          ))}
        </div>
      ) : null}
      {images.some((image) => image.storageStatus === "saving") && (
        <p role="status" className="text-xs text-chat-muted">이미지를 이 기기에 저장하는 중이에요.</p>
      )}
      {images.some((image) => image.storageStatus === "error") && (
        <p role="status" className="max-w-full text-xs text-chat-muted">
          {images.some((image) => image.storageStatus === "error" && image.previewUrl)
            ? "이미지를 이 기기에 저장하지 못했어요. 새로고침하면 이미지가 사라질 수 있어요."
            : "저장된 이미지를 불러오지 못했어요. 새로고침해 다시 시도해 주세요."}
        </p>
      )}
      {images.some((image) => image.storageStatus === "missing") && (
        <p className="text-xs text-chat-muted">이 기기에 저장된 이미지가 없어요.</p>
      )}
      {hasText ? (
        <div className="max-w-full rounded-2xl border border-chat-brand/25 bg-chat-brand/10 px-3 py-2 text-sm leading-snug wrap-anywhere whitespace-pre-wrap text-chat-ink-2 sm:px-4 sm:py-3 sm:text-base">
          {message.text}
        </div>
      ) : null}
      {preview?.previewUrl ? (
        <ImageLightbox
          src={preview.previewUrl}
          alt={preview.name}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </div>
  );
}

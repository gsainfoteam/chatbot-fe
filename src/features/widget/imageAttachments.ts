// 위젯 이미지 첨부 검증·생성 유틸리티 (chatbot-be platform-chat-contract 기준)
// node --test 에서 직접 불러올 수 있도록 브라우저 전역에 의존하지 않는 순수 로직을 분리한다.

export const MAX_IMAGE_ATTACHMENTS = 3;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MiB

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export type ImageValidationError =
  | "empty"
  | "tooLarge"
  | "unsupportedFormat"
  | "maxCount";

export interface WidgetImageAttachment {
  /** 백엔드 manifest(payload.images[].id) 및 image_<id> 파일 필드와 맞추는 UUID */
  id: string;
  /** 검증된 MIME 타입으로 정규화한 Blob */
  file: Blob;
  mimeType: AllowedImageMimeType;
  name: string;
  size: number;
  /** 썸네일/확대 보기용 Object URL */
  previewUrl: string;
}

const MIME_EXTENSIONS: Record<AllowedImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(bytes[start + i]);
  }
  return out;
}

/**
 * 바이트 매직 헤더로 정적 JPEG·PNG·WebP 여부를 판별한다.
 * GIF·HEIC·APNG(acTL)·애니메이션 WebP(ANIM/ANMF/VP8X animation bit) 등
 * 백엔드가 거부하는 형식은 null을 반환한다.
 */
export function detectStaticImageMimeType(
  bytes: Uint8Array,
): AllowedImageMimeType | null {
  if (bytes.length < 3) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A (APNG의 acTL 청크가 있으면 거부)
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 8;
    while (offset + 12 <= bytes.length) {
      const length = view.getUint32(offset, false);
      const type = readAscii(bytes, offset + 4, 4);
      if (type === "acTL") return null;
      if (type === "IEND") break;
      const next = offset + 12 + length;
      if (next <= offset || next > bytes.length) break;
      offset = next;
    }
    return "image/png";
  }

  // WebP: RIFF....WEBP (VP8X 애니메이션 플래그 또는 ANIM/ANMF 청크가 있으면 거부)
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const fourCc = readAscii(bytes, offset, 4);
      const chunkSize = view.getUint32(offset + 4, true);
      if (fourCc === "ANIM" || fourCc === "ANMF") return null;
      if (fourCc === "VP8X" && offset + 8 < bytes.length) {
        const flags = bytes[offset + 8];
        if ((flags & 0x02) !== 0) return null;
      }
      const paddedSize = chunkSize + (chunkSize % 2);
      const next = offset + 8 + paddedSize;
      if (next <= offset || next > bytes.length) break;
      offset = next;
    }
    return "image/webp";
  }

  return null;
}

/** 백엔드 UUID 검증(class-validator isUUID)을 통과하는 UUID v4 생성 */
export function generateAttachmentId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function validateImageBytes(bytes: Uint8Array): {
  mimeType: AllowedImageMimeType | null;
  error: Exclude<ImageValidationError, "maxCount"> | null;
} {
  if (bytes.byteLength === 0) {
    return { mimeType: null, error: "empty" };
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return { mimeType: null, error: "tooLarge" };
  }
  const mimeType = detectStaticImageMimeType(bytes);
  if (!mimeType) {
    return { mimeType: null, error: "unsupportedFormat" };
  }
  return { mimeType, error: null };
}

export function resolveAttachmentFilename(
  name: string | undefined,
  id: string,
  mimeType: AllowedImageMimeType,
): string {
  const trimmed = name?.trim();
  if (trimmed) return trimmed;
  return `${id}.${MIME_EXTENSIONS[mimeType]}`;
}

export async function validateImageFile(
  file: Blob & { name?: string },
): Promise<{
  attachment: WidgetImageAttachment | null;
  error: Exclude<ImageValidationError, "maxCount"> | null;
}> {
  if (file.size === 0) {
    return { attachment: null, error: "empty" };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { attachment: null, error: "tooLarge" };
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const { mimeType, error } = validateImageBytes(bytes);
  if (!mimeType || error) {
    return { attachment: null, error: error ?? "unsupportedFormat" };
  }

  const id = generateAttachmentId();
  const name = resolveAttachmentFilename(file.name, id, mimeType);
  // 브라우저가 빈 MIME이나 잘못된 MIME을 주더라도 매직 바이트 기준 MIME으로 보정한다.
  const normalizedBlob = new Blob([bytes], { type: mimeType });
  const previewUrl = URL.createObjectURL(normalizedBlob);

  return {
    attachment: {
      id,
      file: normalizedBlob,
      mimeType,
      name,
      size: bytes.byteLength,
      previewUrl,
    },
    error: null,
  };
}

export function imageValidationErrorMessage(error: ImageValidationError): string {
  switch (error) {
    case "empty":
      return "빈 이미지 파일은 첨부할 수 없습니다.";
    case "tooLarge":
      return "이미지는 장당 10MB 이하만 첨부할 수 있습니다.";
    case "unsupportedFormat":
      return "JPEG·PNG·WebP 형식의 정적 이미지만 첨부할 수 있습니다.";
    case "maxCount":
      return `이미지는 최대 ${MAX_IMAGE_ATTACHMENTS}장까지 첨부할 수 있습니다.`;
  }
}

export function revokeAttachmentUrls(
  attachments: ReadonlyArray<Pick<WidgetImageAttachment, "previewUrl">> | undefined,
): void {
  if (!attachments) return;
  for (const attachment of attachments) {
    if (attachment.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
  }
}

import type { ChatSource } from "./types";

export function isZiggleSource(source: ChatSource): boolean {
  try {
    const host = new URL(source.url).hostname;
    return host === "ziggle.gistory.me" || host.endsWith(".ziggle.gistory.me");
  } catch {
    return false;
  }
}

export function sourceTitle(source: ChatSource): string {
  if (source.title) return source.title;
  try {
    const url = new URL(source.url);
    const segment = url.pathname.split("/").filter(Boolean).pop();
    return segment ? decodeURIComponent(segment) : url.hostname;
  } catch {
    return source.url;
  }
}

export function sourceKind(source: ChatSource): "document" | "notice" | "web" | "image" {
  if (source.type === "image") return "image";
  if (isZiggleSource(source)) return "notice";
  // 현재 API에는 문서 분류가 없으므로 URL과 제목의 확장자를 사용합니다.
  if (/\.(pdf|hwp|hwpx|docx?|pptx?|xlsx?|txt)(?:$|[?#])/i.test(source.url) ||
      /\.(pdf|hwp|hwpx|docx?|pptx?|xlsx?|txt)$/i.test(source.title ?? "")) {
    return "document";
  }
  return "web";
}

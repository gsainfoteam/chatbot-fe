import type { ChatSource } from "./types";

export function isWidgetResourcePath(value: string): boolean {
  if (!value.startsWith("/api/v1/widget/messages/resources/") || /[\\\r\n]/.test(value)) return false;
  return new URL(value, "https://resource.invalid").pathname.startsWith("/api/v1/widget/messages/resources/");
}

/** Fragment links into the same page count as one referenced document. */
export function sourceKey(value: string): string | null {
  try {
    const relative = isWidgetResourcePath(value);
    const url = new URL(value, relative ? "https://resource.invalid" : undefined);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.hash = "";
    return relative ? `${url.pathname}${url.search}` : url.href;
  } catch {
    return null;
  }
}

export function uniqueSources(sources: ChatSource[]): ChatSource[] {
  const result = new Map<string, ChatSource>();
  for (const source of sources) {
    const key = sourceKey(source.url);
    if (!key) continue;
    const previous = result.get(key);
    if (!previous) result.set(key, source);
    else if (!previous.title && source.title) result.set(key, { ...previous, title: source.title });
  }
  return [...result.values()];
}

export function sourceBadge(source: ChatSource): { label: string; icon: string } {
  switch (sourceKind(source)) {
    case "notice": return { label: "Ziggle", icon: "ziggle" };
    case "document": return { label: "문서", icon: "link" };
    case "image": return { label: "이미지", icon: "link" };
    default: {
      try {
        return { label: new URL(source.url).hostname.replace(/^www\./, ""), icon: "globe" };
      } catch {
        return { label: "링크", icon: "globe" };
      }
    }
  }
}

/** Try the source site's own favicon; no third-party lookup service is needed. */
export function sourceFavicon(value: string): string | null {
  const key = sourceKey(value);
  return key && !isWidgetResourcePath(key) ? new URL("/favicon.ico", key).href : null;
}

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
    const url = new URL(source.url, isWidgetResourcePath(source.url) ? "https://resource.invalid" : undefined);
    const segment = url.pathname.split("/").filter(Boolean).pop();
    return segment ? decodeURIComponent(segment) : url.hostname;
  } catch {
    return source.url;
  }
}

export function sourceKind(source: ChatSource): "document" | "notice" | "web" | "image" {
  if (source.kind) return source.kind;
  if (isWidgetResourcePath(source.url)) return source.type === "image" ? "image" : "document";
  if (source.type === "image") return "image";
  if (isZiggleSource(source)) return "notice";
  // 현재 API에는 문서 분류가 없으므로 URL과 제목의 확장자를 사용합니다.
  if (/\.(pdf|hwp|hwpx|docx?|pptx?|xlsx?|txt)(?:$|[?#])/i.test(source.url) ||
      /\.(pdf|hwp|hwpx|docx?|pptx?|xlsx?|txt)$/i.test(source.title ?? "")) {
    return "document";
  }
  return "web";
}

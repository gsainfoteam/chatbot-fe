import { createContext } from "react";

// 홈 채팅이 사용할 위젯 키.
// 우선순위: VITE_WIDGET_KEY 환경 변수 → index.html의 gist-widget-key 메타 태그.
// 서비스 페이지에는 플로팅 위젯을 붙이지 않고, 채팅 API 식별용 키만 둔다.

let cachedKey: string | null | undefined;

export function getWidgetKey(): string | null {
  if (cachedKey !== undefined) return cachedKey;

  const fromEnv = import.meta.env.VITE_WIDGET_KEY as string | undefined;
  if (fromEnv && fromEnv.trim()) {
    cachedKey = fromEnv.trim();
    return cachedKey;
  }

  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="gist-widget-key"]',
  );
  const fromMeta = meta?.content?.trim();
  cachedKey = fromMeta || null;
  return cachedKey;
}

/**
 * 위젯 세션에 넘길 페이지 주소.
 * 세션 API는 이 주소의 도메인이 위젯 키 허용 목록에 있어야 발급된다.
 * 로컬 개발 주소(localhost)는 목록에 없으므로, 이 서비스의 공개 주소로 발급받는다.
 */
const SERVICE_PAGE_URL = "https://chatbot.gistory.me/";

export function getWidgetPageUrl(): string {
  const configured = import.meta.env.VITE_WIDGET_PAGE_URL as string | undefined;
  if (configured?.trim()) return configured.trim();
  if (typeof window === "undefined") return SERVICE_PAGE_URL;
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") return SERVICE_PAGE_URL;
  return window.location.href;
}

// Embedded widgets supply their host page and key instead of the home defaults.
export const WidgetSessionContext = createContext({
  getWidgetKey,
  getPageUrl: getWidgetPageUrl,
});

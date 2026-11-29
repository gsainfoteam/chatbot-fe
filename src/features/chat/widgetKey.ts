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

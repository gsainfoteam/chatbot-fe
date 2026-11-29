const CS_ORIGIN = "https://cs.gistory.me/";

/**
 * 위젯 헤더의 신고와 같은 고객지원 접수.
 * service 값으로 답변 제보와 콘솔 기능 제보를 나눠 받는다.
 */
export type CsReportKind = "answer" | "console";

const SERVICE_BY_KIND: Record<CsReportKind, string> = {
  answer: "chatbot",
  console: "chatbot-console",
};

export function csReportUrl(kind: CsReportKind): string {
  const url = new URL(CS_ORIGIN);
  url.searchParams.set("service", SERVICE_BY_KIND[kind]);
  return url.toString();
}

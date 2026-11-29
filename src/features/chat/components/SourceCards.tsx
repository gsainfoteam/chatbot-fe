import type { ChatSource } from "../types";

import { sourceKind, sourceTitle } from "../sourceUtils";

const groups = [
  { kind: "document", label: "참고 문서", icon: "link" },
  { kind: "notice", label: "관련 공지", icon: "ziggle" },
  { kind: "web", label: "웹 출처", icon: "globe" },
  { kind: "image", label: "참고 이미지", icon: "link" },
] as const;

/** 답변 카드 안에서 출처 유형별로 원문 링크를 표시합니다. */
export default function SourceCards({ sources }: { sources: ChatSource[] }) {
  if (sources.length === 0) return null;

  return (
    <section aria-label="답변 출처" className="mt-1 flex flex-col gap-2 border-t border-chat-border pt-3">
      {groups.map(({ kind, label, icon }) => {
        const items = sources.filter((source) => sourceKind(source) === kind);
        if (!items.length) return null;
        return (
          <div key={kind} className="flex flex-col items-start gap-1.5">
            <h3 className="text-xs leading-[18px] font-normal text-chat-sidebar-muted">{label}</h3>
            <ul className="flex max-w-full flex-wrap gap-2">
              {items.map((source, index) => (
                <li key={`${source.url}-${index}`} className="min-w-0 max-w-full">
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={sourceTitle(source)}
                    className="flex max-w-full items-center gap-1.5 rounded-chat-sm border border-chat-border bg-chat-surface px-2 py-1 text-xs leading-[18px] text-chat-muted transition-colors hover:bg-chat-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand"
                  >
                    <img src={`/chat-icons/${icon}.svg`} alt="" className="shrink-0" />
                    <span className="max-w-[184px] truncate">{sourceTitle(source)}</span>
                    {(kind === "document" || kind === "image") && <img src="/chat-icons/external.svg" alt="" className="shrink-0" />}
                    <span className="sr-only"> (새 탭에서 열림)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

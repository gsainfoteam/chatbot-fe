import { useState } from "react";
import type { ChatSource } from "../types";
import { sourceBadge, sourceTitle, uniqueSources } from "../sourceUtils";
import SourceLink from "./SourceLink";
import SourceIcon from "./SourceIcon";

/** 본문 첫 인용에는 배지, 답변 하단에는 중복 없는 원문 목록을 표시합니다. */
export default function SourceCards({ sources }: { sources: ChatSource[] }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const items = uniqueSources(sources);
  const failedItems = items.filter((source) => errors[source.url]);
  if (!items.length) return null;

  return (
    <section aria-label="답변 출처" className="mt-1 flex min-w-0 flex-col gap-2 border-t border-chat-border pt-3">
      <h3 className="text-xs leading-[18px] font-normal text-chat-sidebar-muted">참고 자료</h3>
      <ul className="flex max-w-full flex-wrap gap-2">
        {items.map((source) => (
          <li key={source.url} className="min-w-0 max-w-full">
            <SourceLink
              session={source.sessionFingerprint}
              href={source.url}
              preview={false}
              onResourceError={(message) => setErrors((previous) => {
                const next = { ...previous };
                if (message) next[source.url] = message;
                else delete next[source.url];
                return next;
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="flex max-w-full items-center gap-1.5 rounded-chat-sm border border-chat-border bg-chat-surface px-2 py-1 text-xs leading-[18px] text-chat-muted transition-colors hover:bg-chat-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand"
            >
              <SourceIcon url={source.url} icon={sourceBadge(source).icon} />
              <span className="min-w-0 max-w-[184px] truncate">{sourceTitle(source)}</span>
              <img src="/chat-icons/external.svg" alt="" className="size-3.5 shrink-0" />
              <span className="sr-only"> (새 탭에서 열림)</span>
            </SourceLink>
          </li>
        ))}
      </ul>
      {failedItems.length > 0 && (
        <div role="alert" aria-label="참고 자료 열기 오류" className="min-w-0 space-y-1 text-xs leading-5 wrap-anywhere text-chat-sidebar-muted [contain:inline-size]">
          {failedItems.map((source) => (
            <p key={source.url}>{sourceTitle(source)}: {errors[source.url]}</p>
          ))}
        </div>
      )}
    </section>
  );
}

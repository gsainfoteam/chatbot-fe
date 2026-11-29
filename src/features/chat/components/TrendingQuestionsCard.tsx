import { cn } from "@/lib/utils";
import type { SuggestedQuestionResponse } from "@/api/types";
import {
  isZiggleSuggestedSource,
  suggestedSourceLabel,
} from "@/features/suggested-questions/sourceLabel";
import { TRENDING_LIMIT, type SuggestedQuestionsState } from "../useSuggestedQuestions";
import {
  SUGGESTION_CARD_CLASS,
  SUGGESTION_CARD_HEADER_CLASS,
  SUGGESTION_LIST_CLASS,
  SUGGESTION_ROW_CLASS,
} from "./SuggestionTabsCard";
import { FlameIcon } from "./SuggestionIcons";

interface TrendingQuestionsCardProps {
  state: SuggestedQuestionsState;
  onPick: (item: SuggestedQuestionResponse) => void;
  disabled?: boolean;
  className?: string;
}

/** 출처 마크. ziggle은 지글 로고, etc와 아직 모르는 출처는 챗봇 로고. */
function SourceMark({ source }: { source: string }) {
  const ziggle = isZiggleSuggestedSource(source);
  const label = suggestedSourceLabel(source);
  return (
    <span className="flex size-6 shrink-0 items-center justify-center">
      <img
        src={ziggle ? "/chat-icons/ziggle.svg" : "/logo-mark.svg"}
        alt={label}
        className="size-5 object-contain"
      />
    </span>
  );
}

/**
 * '요즘 뜨는 질문' 카드. generationSource가 ADMIN인 질문이 먼저 오고, 각 행 로고는 source를 따른다.
 * 좌측 분류 카드와 헤더·행 높이·패딩을 동일하게 맞춰 나란히 섰을 때 상·하단과 각 행의 기준선이 일치한다.
 */
export default function TrendingQuestionsCard({
  state,
  onPick,
  disabled = false,
  className,
}: TrendingQuestionsCardProps) {
  return (
    <section aria-labelledby="trending-heading" className={cn(SUGGESTION_CARD_CLASS, className)}>
      <h3 id="trending-heading" className={SUGGESTION_CARD_HEADER_CLASS}>
        <FlameIcon className="size-[17px] shrink-0" aria-hidden="true" />
        <span>요즘 뜨는 질문</span>
      </h3>

      {state.status === "loading" ? (
        <div aria-busy="true" className="flex flex-col gap-1 px-5">
          {Array.from({ length: TRENDING_LIMIT }, (_, index) => (
            <div key={index} className="flex min-h-11 items-center gap-2.5 sm:min-h-9">
              <div className="size-6 shrink-0 animate-pulse rounded-full bg-chat-hover" />
              <div className="h-4 w-3/5 animate-pulse rounded bg-chat-hover" />
            </div>
          ))}
          <span className="sr-only">요즘 뜨는 질문을 불러오는 중</span>
        </div>
      ) : (
        <ul
          className={cn(
            SUGGESTION_LIST_CLASS,
            "animate-in fade-in-0 duration-200 motion-reduce:animate-none",
          )}
        >
          {state.items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onPick(item)}
                className={SUGGESTION_ROW_CLASS}
              >
                <SourceMark source={item.source} />
                <span className="min-w-0 break-keep">{item.question}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

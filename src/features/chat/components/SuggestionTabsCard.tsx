import type { ComponentType, SVGProps } from "react";
import { cn } from "@/lib/utils";
import { SegmentedControl, type SegmentedControlOption } from "@/components/common";
import { suggestionCategories, type SuggestionCategoryId } from "../suggestions";
import { ChildHeadIcon, GraduationCapIcon, SchoolIcon } from "./SuggestionIcons";

const CATEGORY_ICONS: Record<SuggestionCategoryId, ComponentType<SVGProps<SVGSVGElement>>> = {
  freshman: ChildHeadIcon,
  "campus-life": SchoolIcon,
  career: GraduationCapIcon,
};

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";

/**
 * 추천 질문 카드 공통 틀 (좌측 카테고리 카드 · 우측 '요즘 뜨는 질문' 카드 동일 규격)
 * 위아래 16px, 헤더(20px) + 간격(10px) + 행 3개(각 36px, 간격 4px) → 데스크톱 높이 180px 일치
 */
export const SUGGESTION_CARD_CLASS =
  "flex flex-col gap-2.5 rounded-[14px] border border-chat-sidebar-border bg-chat-surface py-4 shadow-[0_1px_2px_rgba(18,24,39,0.03)]";

/** 카드 상단 브랜드 라벨 (아이콘 17px + 12px 텍스트, 높이 20px 고정) */
export const SUGGESTION_CARD_HEADER_CLASS =
  "flex h-5 items-center gap-1.5 px-5 text-xs leading-none font-medium text-chat-brand-text";

/**
 * 추천 질문 목록: 좌우 8px 띄워 호버 바탕이 카드 가장자리에 붙지 않게 한다.
 * 행 안쪽 12px과 합쳐 글자는 카드 머리(20px)와 같은 줄에서 시작한다.
 */
export const SUGGESTION_LIST_CLASS = "flex flex-col gap-1 px-2";

/**
 * 추천 질문 한 줄 (14px, 화살표 없이, 호버 시 옅은 브랜드 바탕).
 * 데스크톱 최소 36px로 '요즘 뜨는 질문'(24px 불꽃 + 위아래 6px)과 행 높이를 맞춘다.
 * 모바일은 터치하기 쉽게 최소 44px.
 */
export const SUGGESTION_ROW_CLASS = cn(
  "flex min-h-11 w-full items-center gap-2.5 rounded-chat-md px-3 py-1.5 text-left text-sm leading-normal font-medium text-chat-sidebar-ink transition-[background-color,color,transform] duration-150 hover:bg-chat-brand-50 hover:text-chat-ink active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:text-chat-sidebar-ink disabled:active:scale-100 sm:min-h-9",
  FOCUS_RING,
);

export type CategoryTransitionDirection = -1 | 0 | 1;

interface SuggestionCategoryTabsProps {
  selectedId: SuggestionCategoryId;
  onSelect: (id: SuggestionCategoryId) => void;
  className?: string;
}

/** 공용 SegmentedControl에 넘길 아이콘 옵션. 아이콘만 보이고 이름은 화면 읽기 프로그램용으로 숨겨 둔다 */
const CATEGORY_OPTIONS: SegmentedControlOption<SuggestionCategoryId>[] = suggestionCategories.map(
  (category) => {
    const Icon = CATEGORY_ICONS[category.id];
    return {
      value: category.id,
      label: (
        <>
          <Icon className="size-[17px] shrink-0" aria-hidden="true" />
          <span className="sr-only">{category.tabLabel}</span>
        </>
      ),
    };
  },
);

/**
 * 새내기 · 학교생활 · 진로 아이콘 세그먼트 (공용 SegmentedControl 사용, 호버 문구 없음).
 * '무엇부터 물어볼지 고민된다면' 제목과 같은 줄 오른쪽에 놓이고, 아래 카드와는 떨어져 있다.
 */
export function SuggestionCategoryTabs({
  selectedId,
  onSelect,
  className,
}: SuggestionCategoryTabsProps) {
  return (
    <SegmentedControl
      size="sm"
      ariaLabel="질문 분류"
      value={selectedId}
      onValueChange={onSelect}
      options={CATEGORY_OPTIONS}
      className={cn("shrink-0", className)}
    />
  );
}

interface SuggestionTabsCardProps {
  selectedId: SuggestionCategoryId;
  direction?: CategoryTransitionDirection;
  onPick: (question: string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * 선택된 분류의 안내 문구('GIST 새내기에요!' 등)와 질문 3개를 보여주는 카드.
 * 전환 방향에 맞춰 문구와 질문이 부드럽게 바뀐다.
 */
export default function SuggestionTabsCard({
  selectedId,
  direction = 0,
  onPick,
  disabled = false,
  className,
}: SuggestionTabsCardProps) {
  const selected =
    suggestionCategories.find((c) => c.id === selectedId) ?? suggestionCategories[0];
  const SelectedIcon = CATEGORY_ICONS[selected.id];
  const enterClass =
    direction > 0
      ? "suggestion-enter-right"
      : direction < 0
        ? "suggestion-enter-left"
        : "";

  return (
    <div
      role="region"
      aria-label={`${selected.tabLabel} 추천 질문`}
      aria-live="polite"
      className={cn(
        SUGGESTION_CARD_CLASS,
        "overflow-x-clip",
        className,
      )}
    >
      <p
        key={`label-${selected.id}`}
        className={cn(SUGGESTION_CARD_HEADER_CLASS, enterClass)}
      >
        <SelectedIcon className="size-[17px] shrink-0" aria-hidden="true" />
        <span>{selected.label}</span>
      </p>

      <ul key={selected.id} className={SUGGESTION_LIST_CLASS}>
        {selected.questions.map((question, index) => (
          <li
            key={question}
            className={enterClass}
            style={
              direction !== 0
                ? { animationDelay: `${index * 35}ms` }
                : undefined
            }
          >
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(question)}
              className={SUGGESTION_ROW_CLASS}
            >
              <span className="break-keep">{question}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

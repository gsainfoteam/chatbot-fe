import { useState } from "react";
import { useNavigate } from "react-router-dom";
import TopBar from "./TopBar";
import Composer from "./Composer";
import ChatFooter from "./ChatFooter";
import CursorGlow from "./CursorGlow";
import RepelHeading from "./RepelHeading";
import SuggestionTabsCard, {
  SuggestionCategoryTabs,
  type CategoryTransitionDirection,
} from "./SuggestionTabsCard";
import TrendingQuestionsCard from "./TrendingQuestionsCard";
import { hasActiveStream, sendMessage, useChatStore } from "../chatStore";
import { suggestionCategories, type SuggestionCategoryId } from "../suggestions";
import { useSuggestedQuestions } from "../useSuggestedQuestions";

/**
 * 홈(새 대화) 메인 영역: 인사말 → 입력창 (Figma 최종 01·02) → 추천 질문 (Figma '02 후') → 푸터
 */
export default function HomeView() {
  const navigate = useNavigate();
  const { streaming } = useChatStore();
  const [value, setValue] = useState("");
  const [categorySelection, setCategorySelection] = useState<{
    id: SuggestionCategoryId;
    direction: CategoryTransitionDirection;
  }>({
    id: suggestionCategories[0].id,
    direction: 0,
  });
  const trending = useSuggestedQuestions();

  const handleSelectCategory = (nextId: SuggestionCategoryId) => {
    setCategorySelection((prev) => {
      if (prev.id === nextId) return prev;
      const prevIdx = suggestionCategories.findIndex((c) => c.id === prev.id);
      const nextIdx = suggestionCategories.findIndex((c) => c.id === nextId);
      return {
        id: nextId,
        direction: nextIdx > prevIdx ? 1 : -1,
      };
    });
  };

  // 위젯 세션이 하나라 다른 대화의 답변이 끝날 때까지는 새 질문을 보낼 수 없다
  // TODO(BE 연결): 429(질문 횟수 초과) 안내가 생기면 여기서 입력창·추천 질문도 잠근다
  const blocked = hasActiveStream(streaming);

  // 새 대화를 만들고 바로 스레드 화면으로 이동 (스트리밍은 저장소에서 이어짐)
  // prompt가 있으면(추천 질문) 말풍선엔 text, 채팅 요청엔 prompt를 보낸다
  const submit = (text: string, prompt?: string | null) => {
    const id = sendMessage(null, text, { prompt });
    if (!id) return;
    setValue("");
    navigate(`/c/${id}`);
  };

  return (
    <>
      {/* isolate: 커서 글로우(-z-10)를 이 영역 배경 위·내용 아래에 가둔다. 푸터도 내부에 두어 배경과 이어지게 한다 */}
      <div className="chat-home-bg relative isolate flex min-h-0 flex-1 flex-col">
        <CursorGlow />
        {/* 데스크톱은 상단 바 없이 사이드바만, 모바일은 로고 + 메뉴(드로어 열기) (Figma 최종 09) */}
        <div className="lg:hidden">
          <TopBar />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {/*
            가운데 정렬 대신 위에서부터 쌓는다: 추천 카드가 펼쳐져도 인사말·입력창 위치는 그대로,
            질문 영역만 아래로 늘어난다. 데스크톱 상단 여백은 화면 높이에 맞춰 48~144px
          */}
          <div className="mx-auto flex w-full max-w-[832px] flex-col gap-6 px-5 pt-4 pb-8 sm:gap-7 sm:px-6 sm:pt-6 sm:pb-10 lg:px-0 lg:pt-[clamp(48px,14vh,144px)] lg:pb-12">
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="text-xs leading-normal font-medium text-chat-brand-text sm:text-sm">
                학교생활의 첫 질문, GIST 챗봇
              </p>
              {/* 모바일(Figma 09)은 짧은 문구, 그 이상은 마우스를 가져가면 글자가 밀려나는 인사말 */}
              <h1 className="text-[30px] leading-[1.35] font-bold break-keep text-chat-ink sm:hidden">
                GIST가 처음이라면,
                <span className="block text-chat-brand-text">여기서 물어보세요.</span>
              </h1>
              <RepelHeading
                className="hidden text-center text-5xl leading-[1.25] font-bold break-keep text-chat-ink sm:block"
                lines={[
                  { text: "처음 만나는 GIST," },
                  { text: "궁금한 것부터 물어보세요.", className: "text-chat-brand-text" },
                ]}
              />
              <p className="text-xs leading-normal break-keep text-chat-muted sm:text-base">
                학사부터 학교생활까지, 관련 자료와 함께 찾아드려요.
              </p>
            </div>

            <Composer
              value={value}
              onChange={setValue}
              onSubmit={(images) => {
                const id = sendMessage(null, value, { images });
                if (!id) return false;
                setValue("");
                navigate(`/c/${id}`);
                return true;
              }}
              disabled={blocked}
              placeholder="수강신청, 기숙사, 학교생활… 편하게 물어보세요"
              ariaLabel="질문 입력"
              autoFocus
            />

            <section aria-labelledby="suggested-heading" className="flex flex-col gap-2.5">
              {/*
                제목은 왼쪽, 아이콘 탭은 오른쪽 분류 카드 위 오른쪽 끝에 같은 줄 세로 가운데로 둔다.
                제목은 아래 카드들의 왼쪽 테두리보다 살짝(4px) 안쪽에서 시작한다.
                모바일에서는 아이콘 탭이 분류 카드 바로 위로 내려간다(아래쪽 탭).
              */}
              <div className="flex w-full items-center justify-between gap-2">
                <h2
                  id="suggested-heading"
                  className="pl-1 text-sm leading-normal font-medium text-chat-sidebar-muted"
                >
                  무엇부터 물어볼지 고민된다면
                </h2>
                <SuggestionCategoryTabs
                  selectedId={categorySelection.id}
                  onSelect={handleSelectCategory}
                  className="hidden sm:inline-flex"
                />
              </div>
              {/*
                데스크톱: [요즘 뜨는 질문, 나머지 폭] [분류별 추천 질문 카드, 320px] — 좌우 균형을 위해 넓은 카드를 왼쪽에 둔다.
                두 카드 모두 헤더(20px) + 질문 3줄(각 36px)로 규격을 통일해 상·하단과 각 행의 기준선이 일치한다.
                모바일: 요즘 뜨는 질문이 위, 그 아래 아이콘 탭과 분류 카드.
              */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-4">
                <TrendingQuestionsCard
                  state={trending}
                  disabled={blocked}
                  onPick={(item) => submit(item.question, item.prompt)}
                  className="sm:min-w-0 sm:flex-1"
                />
                <div className="flex flex-col gap-2.5 sm:w-[320px] sm:shrink-0">
                  <SuggestionCategoryTabs
                    selectedId={categorySelection.id}
                    onSelect={handleSelectCategory}
                    className="self-end sm:hidden"
                  />
                  <SuggestionTabsCard
                    selectedId={categorySelection.id}
                    direction={categorySelection.direction}
                    onPick={(question) => submit(question)}
                    disabled={blocked}
                    className="flex-1"
                  />
                </div>
              </div>
            </section>
          </div>
        </div>

        <ChatFooter showCredit />
      </div>
    </>
  );
}

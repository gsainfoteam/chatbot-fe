// 홈 '무엇부터 물어볼지 고민된다면' 탭 3개 — Figma '02 후' 추천 질문 카드 순서·문구 그대로

export type SuggestionCategoryId = "freshman" | "campus-life" | "career";

export interface SuggestionCategory {
  id: SuggestionCategoryId;
  /** 탭 이름 */
  tabLabel: string;
  /** 탭 아래 질문 위에 붙는 친근한 빨간 문구 (12px) */
  label: string;
  /** 탭을 고르면 보이고 누르면 그대로 전송되는 질문 */
  questions: string[];
}

export const suggestionCategories: SuggestionCategory[] = [
  {
    id: "freshman",
    tabLabel: "새내기",
    label: "GIST 새내기에요!",
    questions: [
      "수강 신청은 어떻게 하나요?",
      "학교 Wi-Fi는 어떻게 연결하나요?",
      "어떤 동아리가 있나요?",
    ],
  },
  {
    id: "campus-life",
    tabLabel: "학교생활",
    label: "학교 생활이 궁금해요!",
    questions: [
      "졸업 요건이 궁금해요",
      "교내 장학금은 무엇이 있나요?",
      "재학생 혜택이 궁금해요",
    ],
  },
  {
    id: "career",
    tabLabel: "진로",
    label: "진로를 고민 중이에요!",
    questions: [
      "학부 인턴은 어떻게 시작하나요?",
      "전공별 취업률·진학률이 궁금해요",
      "대학원 진학 절차가 궁금해요",
    ],
  },
];

/** 화면 하단 면책 안내문 (홈 화면 데스크톱 / 모바일 / 대화 화면) */
export const FOOTNOTE_TEXT =
  "GIST 챗봇은 AI로 생성된 답변이며 실수할 수 있습니다. 학사 일정·졸업 요건 등 중요한 정보는 공식 원문을 확인해 주세요.";

export const FOOTNOTE_TEXT_SHORT =
  "AI 답변은 부정확할 수 있어요. 중요한 정보는 공식 원문을 확인해 주세요.";

export const FOOTNOTE_TEXT_THREAD =
  "GIST 챗봇은 실수할 수 있습니다. 중요한 학사·행정 정보는 출처 원문을 확인해 주세요.";

export type QuestionStatus = "PENDING" | "APPROVED" | "REJECTED";
export type QuestionSource = "ADMIN" | "AI";
export interface GenerateSuggestedQuestionsResponse {
  pending: number;
  processed: number;
  saved: number;
  skipped: number;
  failed: number;
}
export interface AdminSuggestedQuestion {
  id: string;
  question: string;
  prompt: string | null;
  /** 생성 주체. 목록 필터도 이 값을 쓴다. */
  source: QuestionSource;
  /** 실제 출처. ziggle, etc, 그리고 이후에 추가되는 문자열. */
  sourceProvider: string;
  status: QuestionStatus;
  noticeId: number | null;
  noticeTitle: string | null;
  noticeUrl: string | null;
  reviewedByIdpUuid: string | null;
  reviewedAt: string | null;
  expiresAt: string | null;
  expired: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface SuggestedQuestionFilters {
  page: number;
  status: QuestionStatus | "all";
  source: QuestionSource | "all";
  expiry: "all" | "active" | "expired";
}
export interface SuggestedQuestionsResponse {
  items: AdminSuggestedQuestion[];
  page: {
    number: number;
    size: number;
    filteredTotal: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
}
export interface CreateSuggestedQuestion {
  question: string;
  prompt?: string;
  expiresAt: string | null;
}
export interface UpdateSuggestedQuestion {
  question?: string;
  prompt?: string | null;
  status?: QuestionStatus;
  expiresAt?: string | null;
}

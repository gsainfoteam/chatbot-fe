export type QuestionStatus = "PENDING" | "APPROVED" | "REJECTED";
export type QuestionSource = "ADMIN" | "AI";
export interface AdminSuggestedQuestion {
  id: string;
  question: string;
  prompt: string | null;
  source: QuestionSource;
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

import { apiClient } from "@/api/client";
import type {
  AdminSuggestedQuestion,
  CreateSuggestedQuestion,
  SuggestedQuestionFilters,
  SuggestedQuestionsResponse,
  UpdateSuggestedQuestion,
} from "./types";

const ENDPOINT = "/v1/admin/suggested-questions";
export const suggestedQuestionKeys = {
  all: ["adminSuggestedQuestions"] as const,
  list: (filters: SuggestedQuestionFilters) =>
    ["adminSuggestedQuestions", "list", filters] as const,
  detail: (id: string) => ["adminSuggestedQuestions", "detail", id] as const,
};
export async function getAdminSuggestedQuestions(
  filters: SuggestedQuestionFilters,
  signal?: AbortSignal,
): Promise<SuggestedQuestionsResponse> {
  return (
    await apiClient.get<SuggestedQuestionsResponse>(ENDPOINT, {
      params: { ...filters, size: 20 },
      signal,
    })
  ).data;
}
export async function getAdminSuggestedQuestion(
  id: string,
  signal?: AbortSignal,
): Promise<AdminSuggestedQuestion> {
  return (
    await apiClient.get<AdminSuggestedQuestion>(
      `${ENDPOINT}/${encodeURIComponent(id)}`,
      { signal },
    )
  ).data;
}
export async function createAdminSuggestedQuestion(
  body: CreateSuggestedQuestion,
): Promise<AdminSuggestedQuestion> {
  return (await apiClient.post<AdminSuggestedQuestion>(ENDPOINT, body)).data;
}
export async function updateAdminSuggestedQuestion(
  id: string,
  body: UpdateSuggestedQuestion,
): Promise<AdminSuggestedQuestion> {
  return (
    await apiClient.patch<AdminSuggestedQuestion>(
      `${ENDPOINT}/${encodeURIComponent(id)}`,
      body,
    )
  ).data;
}

import { apiClient } from "@/api/client";
import type { WidgetKeyResponse } from "@/api/types";
import type { QuestionLimit } from "./utils";

export async function saveQuestionLimit(
  id: string,
  limit: QuestionLimit | null,
): Promise<WidgetKeyResponse> {
  const endpoint = `/v1/admin/widget-keys/${encodeURIComponent(id)}/question-limit`;
  const response =
    limit === null
      ? await apiClient.delete<WidgetKeyResponse>(endpoint)
      : await apiClient.put<WidgetKeyResponse>(endpoint, limit);
  return response.data;
}

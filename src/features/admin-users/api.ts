import { apiClient } from "@/api/client";
import type {
  AdminRole,
  AdminUser,
  AdminUserFilters,
  AdminUsersResponse,
} from "./types";

const ENDPOINT = "/v1/admin/users";
export const adminUserKeys = {
  all: ["adminUsers"] as const,
  list: (filters: AdminUserFilters) => ["adminUsers", filters] as const,
};

export async function getAdminUsers(
  filters: AdminUserFilters,
  signal?: AbortSignal,
) {
  return (
    await apiClient.get<AdminUsersResponse>(ENDPOINT, {
      params: {
        page: filters.page,
        size: 20,
        role: filters.role === "all" ? undefined : filters.role,
        search: filters.search.trim() || undefined,
      },
      signal,
    })
  ).data;
}

export async function updateAdminUserRole(id: string, role: AdminRole) {
  return (
    await apiClient.patch<AdminUser>(
      `${ENDPOINT}/${encodeURIComponent(id)}/role`,
      { role },
      { skipAuthRefresh: true },
    )
  ).data;
}

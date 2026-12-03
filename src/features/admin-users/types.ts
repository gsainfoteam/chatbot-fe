export type AdminRole = "ADMIN" | "SUPER_ADMIN";

export interface AdminUser {
  id: string;
  idpUuid: string;
  email: string;
  name: string;
  role: AdminRole;
  updatedAt: string;
}

export interface AdminUserFilters {
  page: number;
  role: AdminRole | "all";
  search: string;
}

export interface AdminUsersResponse {
  items: AdminUser[];
  total: number;
  page: number;
  size: number;
}

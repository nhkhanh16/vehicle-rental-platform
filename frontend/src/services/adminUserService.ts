import type { User, UserRole, UserStatus } from "@/types/rental";
import { apiRequest } from "./apiClient";

export type AdminUser = Pick<User, "id" | "email" | "fullName" | "role" | "status">;

export interface AdminUserFilters {
  query: string;
  role: UserRole | "";
  status: UserStatus | "";
}

export type ManagedUserStatus = Extract<UserStatus, "ACTIVE" | "SUSPENDED">;

export async function getAdminUsers(filters: AdminUserFilters, signal: AbortSignal): Promise<AdminUser[]> {
  const params = new URLSearchParams();
  if (filters.query) params.set("query", filters.query);
  if (filters.role) params.set("role", filters.role);
  if (filters.status) params.set("status", filters.status);

  const query = params.toString();
  const users = await apiRequest<AdminUser[]>("/admin/users" + (query ? "?" + query : ""), { signal });
  if (!Array.isArray(users)) throw new Error("Phản hồi danh sách tài khoản không hợp lệ.");
  return users;
}

export function updateAdminUserStatus(id: number, status: ManagedUserStatus): Promise<void> {
  return apiRequest<void>(`/admin/users/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

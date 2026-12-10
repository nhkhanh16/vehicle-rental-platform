import type { User, UserRole, UserStatus } from "@/types/rental";
import { listDemoUsers, setDemoUserStatus } from "./demoAccounts";
import { apiRequest } from "./apiClient";
import { DEMO_MODE } from "./demoMode";

export type AdminUser = Pick<User, "id" | "email" | "phone" | "fullName" | "role" | "status">;

export interface AdminUserInput {
  fullName: string;
  phone: string;
  email: string;
  role: UserRole;
}

export interface AdminUserFilters {
  query: string;
  role: UserRole | "";
  status: UserStatus | "";
}

export type ManagedUserStatus = Extract<UserStatus, "ACTIVE" | "SUSPENDED">;

export async function getAdminUsers(filters: AdminUserFilters, signal: AbortSignal): Promise<AdminUser[]> {
  signal.throwIfAborted();
  if (!DEMO_MODE) {
    const params = new URLSearchParams();
    if (filters.query) params.set("query", filters.query);
    if (filters.role) params.set("role", filters.role);
    if (filters.status) params.set("status", filters.status);
    const query = params.toString();
    const suffix = query ? `?${query}` : "";
    return apiRequest<AdminUser[]>(`/admin/users${suffix}`, { signal });
  }
  const query = filters.query.toLocaleLowerCase("vi");
  return listDemoUsers().filter((user) =>
    (!filters.role || user.role === filters.role) &&
    (!filters.status || user.status === filters.status) &&
    `${user.fullName} ${user.phone ?? ""} ${user.email ?? ""}`.toLocaleLowerCase("vi").includes(query)
  );
}

export function createAdminUser(input: AdminUserInput & { password: string }): Promise<AdminUser> {
  return apiRequest<AdminUser>("/admin/users", { method: "POST", body: JSON.stringify(input) });
}

export function updateAdminUser(id: number, input: AdminUserInput): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/admin/users/${id}`, { method: "PUT", body: JSON.stringify(input) });
}

export async function updateAdminUserStatus(id: number, status: ManagedUserStatus): Promise<void> {
  if (!DEMO_MODE) {
    await apiRequest(`/admin/users/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    return;
  }
  setDemoUserStatus(id, status);
}

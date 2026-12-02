import type { User, UserRole, UserStatus } from "@/types/rental";
import { listDemoUsers, setDemoUserStatus } from "./demoAccounts";

export type AdminUser = Pick<User, "id" | "email" | "phone" | "fullName" | "role" | "status">;

export interface AdminUserFilters {
  query: string;
  role: UserRole | "";
  status: UserStatus | "";
}

export type ManagedUserStatus = Extract<UserStatus, "ACTIVE" | "SUSPENDED">;

export async function getAdminUsers(filters: AdminUserFilters, signal: AbortSignal): Promise<AdminUser[]> {
  signal.throwIfAborted();
  const query = filters.query.toLocaleLowerCase("vi");
  return listDemoUsers().filter((user) =>
    (!filters.role || user.role === filters.role) &&
    (!filters.status || user.status === filters.status) &&
    `${user.fullName} ${user.phone ?? ""} ${user.email ?? ""}`.toLocaleLowerCase("vi").includes(query)
  );
}

export async function updateAdminUserStatus(id: number, status: ManagedUserStatus): Promise<void> {
  setDemoUserStatus(id, status);
}

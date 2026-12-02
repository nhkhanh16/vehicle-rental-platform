"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import {
  getAdminUsers,
  updateAdminUserStatus,
  type AdminUser,
  type AdminUserFilters,
  type ManagedUserStatus,
} from "@/services/adminUserService";
import type { UserRole, UserStatus } from "@/types/rental";

const EMPTY_FILTERS: AdminUserFilters = { query: "", role: "", status: "" };
const ROLES: UserRole[] = ["RENTER", "HOST", "STAFF", "ADMIN"];
const STATUSES: UserStatus[] = ["ACTIVE", "SUSPENDED", "BANNED"];

const ROLE_LABELS: Record<UserRole, string> = {
  RENTER: "Khách thuê",
  HOST: "Chủ xe",
  STAFF: "Nhân viên",
  ADMIN: "Quản trị viên",
};

const STATUS_META: Record<UserStatus, { label: string; className: string }> = {
  ACTIVE: { label: "Hoạt động", className: "bg-emerald-50 text-emerald-700" },
  SUSPENDED: { label: "Tạm khóa", className: "bg-amber-50 text-amber-800" },
  BANNED: { label: "Bị cấm", className: "bg-rose-50 text-rose-700" },
};

const FILTER_CONTROL = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm";
const SECONDARY_BUTTON = "rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";

type UserListResult =
  | { filters: AdminUserFilters; users: AdminUser[] }
  | { filters: AdminUserFilters; error: string };

export default function AdminUsersPage() {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
        Chỉ quản trị viên được quản lý tài khoản.{" "}
        <Link href="/admin" className="font-medium underline">Về tổng quan</Link>
      </p>
    );
  }
  return <AccountManager key={user.id} currentUserId={user.id} />;
}

function AccountManager({ currentUserId }: { currentUserId: number }) {
  const { showToast } = useToast();
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [result, setResult] = useState<UserListResult | null>(null);
  const [pendingAction, setPendingAction] = useState<{ user: AdminUser; status: ManagedUserStatus } | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getAdminUsers(filters, controller.signal)
      .then((users) => {
        if (!controller.signal.aborted) setResult({ filters, users });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ filters, error: error instanceof Error ? error.message : "Yêu cầu thất bại." });
        }
      });
    return () => controller.abort();
  }, [filters]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingAction(null);
    setFilters({ ...draft, query: draft.query.trim() });
  }

  function resetFilters() {
    setDraft(EMPTY_FILTERS);
    setPendingAction(null);
    setFilters({ ...EMPTY_FILTERS });
  }

  async function confirmStatusChange() {
    if (!pendingAction || updating) return;
    setUpdating(true);

    try {
      await updateAdminUserStatus(pendingAction.user.id, pendingAction.status);
      showToast(pendingAction.status === "ACTIVE" ? "Đã mở khóa tài khoản." : "Đã tạm khóa tài khoản.");
      setPendingAction(null);
      setFilters((current) => ({ ...current }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể cập nhật tài khoản.", "error");
    } finally {
      setUpdating(false);
    }
  }

  const currentResult = result?.filters === filters ? result : null;

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý tài khoản</h1>
      <p className="text-sm text-slate-600">Danh sách tài khoản demo. Thay đổi trạng thái chỉ áp dụng cho dữ liệu mô phỏng.</p>

      <form onSubmit={applyFilters} className="rounded-2xl border border-slate-200 bg-white p-4">
        <fieldset disabled={updating} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
          <label className="space-y-1 text-sm font-medium text-slate-700">
            <span>Tìm tài khoản</span>
            <input
              type="search"
              value={draft.query}
              placeholder="Tên, SĐT hoặc email"
              onChange={(event) => setDraft({ ...draft, query: event.target.value })}
              className={FILTER_CONTROL}
            />
          </label>

          <label className="space-y-1 text-sm font-medium text-slate-700">
            <span>Vai trò</span>
            <select
              value={draft.role}
              onChange={(event) => setDraft({ ...draft, role: event.target.value as AdminUserFilters["role"] })}
              className={FILTER_CONTROL}
            >
              <option value="">Tất cả vai trò</option>
              {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
            </select>
          </label>

          <label className="space-y-1 text-sm font-medium text-slate-700">
            <span>Trạng thái</span>
            <select
              value={draft.status}
              onChange={(event) => setDraft({ ...draft, status: event.target.value as AdminUserFilters["status"] })}
              className={FILTER_CONTROL}
            >
              <option value="">Tất cả trạng thái</option>
              {STATUSES.map((status) => <option key={status} value={status}>{STATUS_META[status].label}</option>)}
            </select>
          </label>

          <div className="flex gap-2">
            <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              Tìm
            </button>
            <button type="button" onClick={resetFilters} className={SECONDARY_BUTTON}>
              Đặt lại
            </button>
          </div>
        </fieldset>
      </form>

      {!currentResult ? (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          Đang tải danh sách tài khoản...
        </p>
      ) : "error" in currentResult ? (
        <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <p role="alert">Không tải được danh sách tài khoản. {currentResult.error}</p>
          <button type="button" onClick={() => setFilters({ ...filters })} className={SECONDARY_BUTTON}>
            Thử lại
          </button>
        </div>
      ) : currentResult.users.length === 0 ? (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          Không tìm thấy tài khoản phù hợp.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Danh sách tài khoản</caption>
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Tài khoản</th>
                <th scope="col" className="px-4 py-3 font-medium">Vai trò</th>
                <th scope="col" className="px-4 py-3 font-medium">Trạng thái</th>
                <th scope="col" className="px-4 py-3 font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentResult.users.map((account) => {
                const status = STATUS_META[account.status];
                const nextStatus = account.status === "ACTIVE" ? "SUSPENDED" :
                  account.status === "SUSPENDED" ? "ACTIVE" : null;
                const actionLabel = nextStatus === "ACTIVE" ? "Mở khóa" : "Tạm khóa";

                return (
                  <tr key={account.id}>
                    <th scope="row" className="min-w-44 px-4 py-3 font-normal">
                      <div className="font-medium text-slate-900">{account.fullName}</div>
                      <div className="break-all text-xs text-slate-600">
                        {[account.phone, account.email].filter(Boolean).join(" • ")}
                      </div>
                    </th>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{ROLE_LABELS[account.role]}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${status.className}`}>
                        {status.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {account.id === currentUserId ? (
                        <span className="whitespace-nowrap text-xs text-slate-500">Tài khoản của bạn</span>
                      ) : pendingAction?.user.id === account.id ? (
                        <div className="min-w-48 space-y-2">
                          <p className="text-xs text-slate-700">{actionLabel} {account.fullName}?</p>
                          <div className="flex gap-2 whitespace-nowrap">
                            <button type="button" disabled={updating} onClick={confirmStatusChange} className={SECONDARY_BUTTON}>
                              {updating ? "Đang cập nhật..." : "Xác nhận"}
                            </button>
                            <button type="button" disabled={updating} onClick={() => setPendingAction(null)} className={SECONDARY_BUTTON}>
                              Hủy
                            </button>
                          </div>
                        </div>
                      ) : nextStatus && (
                        <button
                          type="button"
                          disabled={updating}
                          onClick={() => setPendingAction({ user: account, status: nextStatus })}
                          className={`${SECONDARY_BUTTON} whitespace-nowrap`}
                        >
                          {actionLabel}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

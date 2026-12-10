"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import {
  createAdminUser,
  getAdminUsers,
  updateAdminUser,
  updateAdminUserStatus,
  type AdminUser,
  type AdminUserFilters,
  type ManagedUserStatus,
} from "@/services/adminUserService";
import { DEMO_MODE } from "@/services/demoMode";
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
const PRIMARY_BUTTON = "rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50";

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
  const [editor, setEditor] = useState<AdminUser | "new" | null>(null);
  const [editError, setEditError] = useState("");

  function openEditor(account: AdminUser | "new") {
    setPendingAction(null);
    setEditError("");
    setEditor(account);
  }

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

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || updating) return;

    const fields = new FormData(event.currentTarget);
    const account = {
      fullName: String(fields.get("fullName")).trim(),
      phone: String(fields.get("phone")).trim(),
      email: String(fields.get("email")).trim(),
      role: (fields.get("role") ?? (editor === "new" ? "RENTER" : editor.role)) as UserRole,
    };
    setEditError("");
    setUpdating(true);
    try {
      if (editor === "new") {
        await createAdminUser({ ...account, password: String(fields.get("password")) });
        resetFilters();
      } else {
        await updateAdminUser(editor.id, account);
        setFilters((current) => ({ ...current }));
      }
      showToast(editor === "new" ? "Đã thêm tài khoản." : "Đã cập nhật tài khoản.");
      setEditor(null);
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "Không thể lưu tài khoản.");
    } finally {
      setUpdating(false);
    }
  }

  const currentResult = result?.filters === filters ? result : null;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý tài khoản</h1>
        {!DEMO_MODE && (
          <button type="button" disabled={updating} onClick={() => openEditor("new")} className={PRIMARY_BUTTON}>
            Thêm tài khoản
          </button>
        )}
      </div>
      {DEMO_MODE && <p className="text-sm text-slate-600">Kết nối backend để thêm và chỉnh sửa tài khoản.</p>}
      {editor && (
        <AccountForm
          key={editor === "new" ? "new" : editor.id}
          account={editor === "new" ? null : editor}
          currentUserId={currentUserId}
          saving={updating}
          error={editError}
          onSubmit={saveAccount}
          onClose={() => setEditor(null)}
        />
      )}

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
                      <div className="flex flex-wrap items-center gap-2">
                        {!DEMO_MODE && (
                          <button
                            type="button"
                            disabled={updating}
                            onClick={() => openEditor(account)}
                            className={SECONDARY_BUTTON}
                            aria-label={`Chỉnh sửa tài khoản ${account.fullName}`}
                          >
                            Chỉnh sửa
                          </button>
                        )}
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
                            onClick={() => {
                              setEditor(null);
                              setPendingAction({ user: account, status: nextStatus });
                            }}
                            className={`${SECONDARY_BUTTON} whitespace-nowrap`}
                          >
                            {actionLabel}
                          </button>
                        )}
                      </div>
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

function AccountForm({
  account,
  currentUserId,
  saving,
  error,
  onSubmit,
  onClose,
}: {
  account: AdminUser | null;
  currentUserId: number;
  saving: boolean;
  error: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const fixedRole = account?.id === currentUserId || account?.status === "BANNED";

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <form onSubmit={onSubmit} aria-labelledby="account-editor-title" className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5">
      <h2 id="account-editor-title" ref={heading} tabIndex={-1} className="text-lg font-semibold text-slate-900">
        {account ? `Chỉnh sửa tài khoản · ${account.fullName}` : "Thêm tài khoản"}
      </h2>
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
      <fieldset disabled={saving} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-medium text-slate-700">
            <span>Họ và tên</span>
            <input name="fullName" required maxLength={120} defaultValue={account?.fullName} className={FILTER_CONTROL} />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            <span>Số điện thoại</span>
            <input
              name="phone"
              type="tel"
              required={!account || Boolean(account.phone)}
              pattern="0[0-9]{9}"
              title="10 chữ số, bắt đầu bằng 0"
              maxLength={10}
              defaultValue={account?.phone ?? ""}
              className={FILTER_CONTROL}
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            <span>Email liên hệ</span>
            <input name="email" type="email" maxLength={150} defaultValue={account?.email ?? ""} className={FILTER_CONTROL} />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            <span>Vai trò</span>
            <select
              name="role"
              disabled={fixedRole}
              defaultValue={account?.role ?? "RENTER"}
              aria-describedby={account && !fixedRole ? "account-role-note" : undefined}
              className={FILTER_CONTROL}
            >
              {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
            </select>
            {account && !fixedRole && (
              <span id="account-role-note" className="block text-xs font-normal text-slate-600">
                Tài khoản đã đăng xe cần giữ vai trò chủ xe. Tài khoản từng đặt xe cần giữ quyền thuê xe.
              </span>
            )}
          </label>
          {!account && (
            <label className="space-y-1 text-sm font-medium text-slate-700">
              <span>Mật khẩu ban đầu</span>
              <input
                name="password"
                type="password"
                required
                minLength={8}
                maxLength={72}
                placeholder="Ít nhất 8 ký tự"
                autoComplete="new-password"
                className={FILTER_CONTROL}
              />
            </label>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={PRIMARY_BUTTON}>
            {saving ? "Đang lưu..." : account ? "Lưu thay đổi" : "Tạo tài khoản"}
          </button>
          <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>Hủy</button>
        </div>
      </fieldset>
    </form>
  );
}

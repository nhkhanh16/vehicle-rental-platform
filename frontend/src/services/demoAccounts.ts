import { SEED_USERS } from "@/data/seed";
import type { User, UserStatus } from "@/types/rental";
import type { RegisterInput } from "./authService";
import { loadFromStorage, saveToStorage, withMockStorageLock } from "./storage";

const ACCOUNTS = "accounts";
const SESSION = "goride_demo_session";
export const DEMO_PASSWORD = "GoRideDemo!";

type MockAccount = { user: User; passwordDigest?: string; passwordPhone?: string };

function accounts() {
  return loadFromStorage<MockAccount[]>(ACCOUNTS, SEED_USERS.map((user) => ({ user })));
}

export function listDemoUsers() {
  return accounts().map((account) => account.user);
}

export function setDemoUserStatus(id: number, status: UserStatus) {
  const all = accounts();
  const target = all.find((account) => account.user.id === id);
  if (!target || target.user.status === "BANNED" || currentDemoUser()?.id === id) {
    throw new Error("Không thể đổi trạng thái tài khoản này.");
  }
  saveToStorage(ACCOUNTS, all.map((account) => account === target
    ? { ...account, user: { ...account.user, status } } : account));
}

export function currentDemoUser(): User | null {
  if (typeof window === "undefined") return null;
  const id = Number(window.sessionStorage.getItem(SESSION));
  return listDemoUsers().find((user) => user.id === id && user.status === "ACTIVE") ?? null;
}

export function updateDemoProfile(
  profile: Pick<User, "fullName" | "phone" | "deliveryAddress"> & Partial<Pick<User, "email" | "avatarUrl">>,
  enrollHost = false,
) {
  return withMockStorageLock(() => {
    const current = currentDemoUser();
    const all = accounts();
    const account = all.find(({ user }) => user.id === current?.id);
    if (!current || !account) throw new Error("Vui lòng đăng nhập để cập nhật hồ sơ.");
    if (enrollHost) {
      if (current.role === "HOST") return current;
      if (current.role !== "RENTER") throw new Error("Tài khoản này không thể đăng ký làm chủ xe.");
    }
    if (!profile.phone) throw new Error("Tài khoản đăng nhập bằng mật khẩu cần có số điện thoại.");
    if (all.some(({ user }) => user.id !== current.id && user.phone === profile.phone)) {
      throw new Error("Số điện thoại này đã được dùng cho một tài khoản khác.");
    }
    const updated: User = { ...current, ...profile, role: enrollHost ? "HOST" : current.role };
    saveToStorage(ACCOUNTS, all.map((item) => item === account ? {
      ...account,
      user: updated,
      passwordPhone: account.passwordPhone ?? current.phone ?? undefined,
    } : item));
    return updated;
  });
}

async function hashDemoPassword(phone: string, password: string) {
  const bytes = new TextEncoder().encode(`${phone}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function loginDemoUser(phone: string, password: string, portal: "USER" | "ADMIN" = "USER") {
  const normalizedPhone = phone.trim();
  const account = accounts().find(({ user }) => user.phone === normalizedPhone);
  if (!account || (account.passwordDigest
    ? account.passwordDigest !== await hashDemoPassword(account.passwordPhone ?? normalizedPhone, password)
    : password !== DEMO_PASSWORD)) {
    throw new Error("Số điện thoại hoặc mật khẩu không chính xác.");
  }
  if (account.user.status !== "ACTIVE") throw new Error("Tài khoản demo đang bị khóa.");

  const isInternal = account.user.role === "ADMIN" || account.user.role === "STAFF";
  if (portal === "ADMIN" && !isInternal) {
    throw new Error("Tài khoản không có quyền truy cập trang quản lý.");
  }
  if (portal === "USER" && isInternal) {
    throw new Error("Tài khoản nội bộ vui lòng đăng nhập tại trang quản lý.");
  }

  window.sessionStorage.setItem(SESSION, String(account.user.id));
  return account.user;
}

export async function registerDemoUser(input: RegisterInput) {
  const phone = input.phone.trim();
  const fullName = input.fullName.trim();
  if (!fullName || !/^0\d{9}$/.test(phone) || input.password.length < 8 ||
    input.password !== input.confirmPassword) {
    throw new Error("Vui lòng kiểm tra thông tin đăng ký.");
  }
  const passwordDigest = await hashDemoPassword(phone, input.password);
  const all = accounts();
  if (all.some(({ user }) => user.phone === phone)) throw new Error("Số điện thoại này đã được đăng ký.");
  const user: User = {
    id: Math.max(0, ...all.map((account) => account.user.id)) + 1,
    email: null,
    fullName,
    phone,
    authProvider: "LOCAL",
    role: "RENTER",
    status: "ACTIVE",
    reputationScore: 100,
    createdAt: new Date().toISOString(),
  };
  saveToStorage(ACCOUNTS, [...all, { user, passwordDigest }]);
  return user;
}

export function logoutDemoUser() {
  window.sessionStorage.removeItem(SESSION);
}

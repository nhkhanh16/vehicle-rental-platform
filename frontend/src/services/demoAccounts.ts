import { SEED_USERS } from "@/data/seed";
import type { User, UserStatus } from "@/types/rental";
import type { RegisterInput } from "./authService";
import { loadFromStorage, saveToStorage } from "./storage";

const ACCOUNTS = "accounts";
const SESSION = "goride_demo_session";
export const DEMO_PASSWORD = "GoRideDemo!";

type MockAccount = { user: User; passwordDigest?: string };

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

async function hashDemoPassword(email: string, password: string) {
  const bytes = new TextEncoder().encode(`${email}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function loginDemoUser(email: string, password: string) {
  const account = accounts().find(({ user }) => user.email === email.trim().toLowerCase());
  if (!account || (account.passwordDigest
    ? account.passwordDigest !== await hashDemoPassword(account.user.email, password)
    : password !== DEMO_PASSWORD)) {
    throw new Error("Email hoặc mật khẩu không chính xác.");
  }
  if (account.user.status !== "ACTIVE") throw new Error("Tài khoản demo đang bị khóa.");
  window.sessionStorage.setItem(SESSION, String(account.user.id));
  return account.user;
}

export async function registerDemoUser(input: RegisterInput) {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  if (!fullName || !email || input.password.length < 8 || !["RENTER", "HOST"].includes(input.role)) {
    throw new Error("Vui lòng kiểm tra thông tin đăng ký.");
  }
  const passwordDigest = await hashDemoPassword(email, input.password);
  const all = accounts();
  if (all.some(({ user }) => user.email === email)) throw new Error("Email này đã được đăng ký.");
  const user: User = {
    id: Math.max(0, ...all.map((account) => account.user.id)) + 1,
    email,
    fullName,
    phone: input.phone.trim() || null,
    authProvider: "LOCAL",
    role: input.role,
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

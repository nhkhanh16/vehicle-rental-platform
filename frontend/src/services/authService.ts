import { SEED_DOCUMENTS } from "@/data/seed";
import {
  DocType,
  User,
  UserDocument,
  UserRole,
  VerificationStatus,
} from "@/types/rental";
import { apiRequest, ApiError } from "./apiClient";
import { DEMO_MODE } from "./demoMode";
import { currentDemoUser, loginDemoUser, logoutDemoUser, registerDemoUser } from "./demoAccounts";
import { loadFromStorage, saveToStorage, withMockStorageLock } from "./storage";
import { vietnamInputTime } from "@/utils/rentalTime";

const DOCS_KEY = "goride_user_docs";

export async function getCurrentUser(signal?: AbortSignal): Promise<User | null> {
  if (DEMO_MODE) return currentDemoUser();
  try {
    return await apiRequest<User>("/auth/me", { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function loginUser(phone: string, password: string): Promise<User> {
  if (DEMO_MODE) return loginDemoUser(phone, password, "USER");
  try {
    return await apiRequest<User>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ phone, password }),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new Error("Số điện thoại hoặc mật khẩu không chính xác.");
    }
    if (error instanceof ApiError && error.status === 403) {
      throw new Error("Tài khoản nội bộ vui lòng đăng nhập tại trang quản lý.");
    }
    throw error;
  }
}

export async function loginAdmin(phone: string, password: string): Promise<User> {
  if (DEMO_MODE) return loginDemoUser(phone, password, "ADMIN");
  try {
    return await apiRequest<User>("/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({ phone, password }),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new Error("Số điện thoại hoặc mật khẩu không chính xác.");
    }
    if (error instanceof ApiError && error.status === 403) {
      throw new Error("Tài khoản không có quyền truy cập trang quản lý.");
    }
    throw error;
  }
}

export async function loginWithGoogle(idToken: string): Promise<User> {
  if (DEMO_MODE) {
    throw new Error("Đăng nhập Google cần kết nối máy chủ backend.");
  }
  try {
    return await apiRequest<User>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken }),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      throw new Error("Tài khoản nội bộ không thể đăng nhập bằng Google.");
    }
    throw error;
  }
}

export interface RegisterInput {
  phone: string;
  fullName: string;
  password: string;
  confirmPassword: string;
  role?: Extract<UserRole, "RENTER" | "HOST">;
}

export function registerUser(payload: RegisterInput): Promise<User> {
  if (DEMO_MODE) return registerDemoUser(payload);
  return apiRequest<User>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function logoutUser(): Promise<void> {
  if (DEMO_MODE) return logoutDemoUser();
  return apiRequest<void>("/auth/logout", { method: "POST" });
}

export function getAllDocuments(): UserDocument[] {
  return loadFromStorage<UserDocument[]>(DOCS_KEY, DEMO_MODE ? SEED_DOCUMENTS : []);
}

export function getDocumentsByUser(userId: number): UserDocument[] {
  return getAllDocuments().filter((d) => d.userId === userId);
}

export async function submitKycDocument(user: User, payload: {
  docType: DocType;
  docNumber: string;
  frontImageUrl: string;
  backImageUrl: string;
  expiryDate?: string;
}): Promise<UserDocument> {
  const docNumber = payload.docNumber.trim();
  const today = vietnamInputTime(Date.now()).slice(0, 10);
  if (user.status !== "ACTIVE" || !["RENTER", "HOST"].includes(user.role) ||
    !/^\d{9,15}$/.test(docNumber) || !payload.frontImageUrl || !payload.backImageUrl ||
    (payload.expiryDate && payload.expiryDate < today)) {
    throw new Error("Kiểm tra số, ảnh hai mặt và ngày hết hạn của giấy tờ.");
  }

  return withMockStorageLock(() => {
    const docs = getAllDocuments();
    if (docs.some((doc) => doc.userId === user.id && doc.docType === payload.docType &&
      (doc.verificationStatus === "PENDING" || (doc.verificationStatus === "APPROVED" && (!doc.expiryDate || doc.expiryDate >= today))))) {
      throw new Error("Loại giấy tờ này đang chờ duyệt hoặc đã được xác minh và còn hạn.");
    }
    const newDoc: UserDocument = {
      ...payload, docNumber, id: docs.reduce((next, doc) => Math.max(next, doc.id + 1), Date.now()),
      userId: user.id, userName: user.fullName, verificationStatus: "PENDING", createdAt: new Date().toISOString(),
    };
    saveToStorage(DOCS_KEY, [newDoc, ...docs]);
    return newDoc;
  });
}

export async function reviewKycDocument(
  reviewer: User,
  docId: number,
  status: Exclude<VerificationStatus, "PENDING">,
  rejectionReason?: string
): Promise<void> {
  if (!["ADMIN", "STAFF"].includes(reviewer.role) || reviewer.status !== "ACTIVE") throw new Error("Bạn không có quyền duyệt hồ sơ.");
  if (status === "REJECTED" && !rejectionReason?.trim()) throw new Error("Vui lòng nhập lý do từ chối.");
  return withMockStorageLock(() => {
    const docs = getAllDocuments();
    const doc = docs.find((entry) => entry.id === docId && entry.verificationStatus === "PENDING");
    if (!doc) throw new Error("Hồ sơ không còn chờ duyệt.");
    if (status === "APPROVED" && doc.expiryDate && doc.expiryDate < vietnamInputTime(Date.now()).slice(0, 10)) {
      throw new Error("Giấy tờ đã hết hạn.");
    }
    saveToStorage(DOCS_KEY, docs.map((entry) => entry === doc ? {
      ...entry, verificationStatus: status, rejectionReason: status === "REJECTED" ? rejectionReason?.trim() : undefined,
    } : entry));
  });
}

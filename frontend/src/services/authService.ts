import { SEED_DOCUMENTS } from "@/data/seed";
import {
  DocType,
  User,
  UserDocument,
  UserRole,
  VerificationStatus,
} from "@/types/rental";
import { apiRequest, ApiError } from "./apiClient";
import { loadFromStorage, saveToStorage } from "./storage";

const DOCS_KEY = "goride_user_docs";

export async function getCurrentUser(signal?: AbortSignal): Promise<User | null> {
  try {
    return await apiRequest<User>("/auth/me", { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function loginUser(email: string, password: string): Promise<User> {
  try {
    return await apiRequest<User>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new Error("Email hoặc mật khẩu không chính xác.");
    }
    throw error;
  }
}

export interface RegisterInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: Extract<UserRole, "RENTER" | "HOST">;
}

export function registerUser(payload: RegisterInput): Promise<User> {
  return apiRequest<User>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function logoutUser(): Promise<void> {
  return apiRequest<void>("/auth/logout", { method: "POST" });
}

export function getAllDocuments(): UserDocument[] {
  return loadFromStorage<UserDocument[]>(DOCS_KEY, SEED_DOCUMENTS);
}

export function getDocumentsByUser(userId: number): UserDocument[] {
  return getAllDocuments().filter((d) => d.userId === userId);
}

export function submitKycDocument(payload: {
  userId: number;
  userName: string;
  docType: DocType;
  docNumber: string;
  frontImageUrl: string;
  backImageUrl: string;
  expiryDate?: string;
}): UserDocument {
  const docs = getAllDocuments();
  const newDoc: UserDocument = {
    id: Date.now(),
    userId: payload.userId,
    userName: payload.userName,
    docType: payload.docType,
    docNumber: payload.docNumber.trim(),
    frontImageUrl: payload.frontImageUrl.trim(),
    backImageUrl: payload.backImageUrl.trim(),
    expiryDate: payload.expiryDate,
    verificationStatus: "PENDING",
    createdAt: new Date().toISOString(),
  };
  saveToStorage(DOCS_KEY, [newDoc, ...docs]);
  return newDoc;
}

export function reviewKycDocument(
  docId: number,
  status: VerificationStatus,
  rejectionReason?: string
): UserDocument[] {
  const docs = getAllDocuments().map((d) =>
    d.id === docId
      ? {
          ...d,
          verificationStatus: status,
          rejectionReason: status === "REJECTED" ? rejectionReason : undefined,
        }
      : d
  );
  saveToStorage(DOCS_KEY, docs);
  return docs;
}

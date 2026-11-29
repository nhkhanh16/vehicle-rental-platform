import { SEED_DOCUMENTS, SEED_USERS } from "@/data/seed";
import {
  DocType,
  User,
  UserDocument,
  UserRole,
  VerificationStatus,
} from "@/types/rental";
import { loadFromStorage, saveToStorage } from "./storage";

const USERS_KEY = "goride_users";
const CURRENT_USER_KEY = "goride_current_user";
const DOCS_KEY = "goride_user_docs";

export function getUsers(): User[] {
  return loadFromStorage<User[]>(USERS_KEY, SEED_USERS);
}

export function getCurrentUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CURRENT_USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function loginWithEmail(email: string): User {
  const users = getUsers();
  const found = users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase()
  );
  if (!found) {
    throw new Error("Email hoặc mật khẩu không chính xác.");
  }
  saveToStorage(CURRENT_USER_KEY, found);
  return found;
}

export function registerUser(payload: {
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
}): User {
  const users = getUsers();
  if (
    users.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())
  ) {
    throw new Error("Email này đã tồn tại trên hệ thống.");
  }

  const newUser: User = {
    id: Date.now(),
    fullName: payload.fullName.trim(),
    email: payload.email.trim(),
    phone: payload.phone.trim(),
    authProvider: "LOCAL",
    role: payload.role,
    status: "ACTIVE",
    reputationScore: 100,
    createdAt: new Date().toISOString(),
  };

  saveToStorage(USERS_KEY, [...users, newUser]);
  saveToStorage(CURRENT_USER_KEY, newUser);
  return newUser;
}

export function logoutUser(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(CURRENT_USER_KEY);
  }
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

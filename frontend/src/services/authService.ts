import { SEED_DOCUMENTS } from "@/data/seed";
import {
  DocType,
  User,
  UserDocument,
  VerificationStatus,
} from "@/types/rental";
import { apiRequest, ApiError } from "./apiClient";
import { DEMO_MODE } from "./demoMode";
import { currentDemoUser, loginDemoUser, logoutDemoUser, registerDemoUser, updateDemoProfile } from "./demoAccounts";
import { loadFromStorage, saveToStorage, withMockStorageLock } from "./storage";
import { vietnamInputTime } from "@/utils/rentalTime";
import { readMockImage } from "@/utils/mockImage";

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

export interface ProfileInput {
  fullName: string;
  email: string;
  phone: string;
  deliveryAddress: string;
  removeAvatar: boolean;
  avatar?: File;
}

export type HostEnrollmentInput = Pick<ProfileInput, "fullName" | "phone" | "deliveryAddress">;

export async function enrollHost(input: HostEnrollmentInput): Promise<User> {
  const profile = {
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
    deliveryAddress: input.deliveryAddress.trim(),
  };
  if (!profile.fullName || profile.fullName.length > 120 || !/^0[0-9]{9}$/.test(profile.phone)
      || !profile.deliveryAddress || profile.deliveryAddress.length > 300) {
    throw new Error("Kiểm tra họ tên, số điện thoại và địa chỉ liên hệ.");
  }
  if (DEMO_MODE) return updateDemoProfile(profile, true);
  return apiRequest<User>("/users/me/host-enrollment", {
    method: "POST",
    body: JSON.stringify(profile),
  });
}

export async function updateProfile(input: ProfileInput): Promise<User> {
  const { avatar, removeAvatar } = input;
  const profile = {
    fullName: input.fullName.trim(),
    email: input.email.trim() || null,
    phone: input.phone.trim() || null,
    deliveryAddress: input.deliveryAddress.trim() || null,
  };
  if (!profile.fullName || (profile.phone && !/^0\d{9}$/.test(profile.phone))) {
    throw new Error("Kiểm tra họ tên và số điện thoại trước khi lưu hồ sơ.");
  }
  if (avatar && (!["image/jpeg", "image/png"].includes(avatar.type) || avatar.size > 8 * 1024 * 1024)) {
    throw new Error("Chọn ảnh JPG hoặc PNG có dung lượng tối đa 8 MB.");
  }
  if (DEMO_MODE) {
    const avatarUrl = avatar ? await readMockImage(avatar) : removeAvatar ? null : currentDemoUser()?.avatarUrl;
    return updateDemoProfile({ ...profile, avatarUrl });
  }
  const body = new FormData();
  body.set("profile", new Blob([JSON.stringify({ ...profile, removeAvatar })], { type: "application/json" }));
  if (avatar) body.set("avatar", avatar);
  return apiRequest<User>("/users/me/profile", { method: "PUT", body });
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

export async function getAllDocuments(signal?: AbortSignal): Promise<UserDocument[]> {
  if (!DEMO_MODE) return apiRequest<UserDocument[]>("/admin/kyc-documents", { signal });
  return getDemoDocuments();
}

export async function getDocumentsByUser(userId: number, signal?: AbortSignal): Promise<UserDocument[]> {
  if (!DEMO_MODE) return apiRequest<UserDocument[]>("/users/me/kyc-documents", { signal });
  return getDemoDocuments().filter((d) => d.userId === userId);
}

function getDemoDocuments(): UserDocument[] {
  return loadFromStorage<UserDocument[]>(DOCS_KEY, SEED_DOCUMENTS);
}

export async function submitKycDocument(user: User, payload: {
  docType: DocType;
  docNumber: string;
  frontImage: File;
  backImage: File;
  expiryDate?: string;
}): Promise<UserDocument> {
  const docNumber = payload.docNumber.trim();
  const today = vietnamInputTime(Date.now()).slice(0, 10);
  if (user.status !== "ACTIVE" || !["RENTER", "HOST"].includes(user.role) ||
    !/^\d{9,15}$/.test(docNumber) || !payload.frontImage?.size || !payload.backImage?.size ||
    (payload.expiryDate && payload.expiryDate < today)) {
    throw new Error("Kiểm tra số, ảnh hai mặt và ngày hết hạn của giấy tờ.");
  }

  if (!DEMO_MODE) {
    const formData = new FormData();
    formData.set("docType", payload.docType);
    formData.set("docNumber", docNumber);
    if (payload.expiryDate) formData.set("expiryDate", payload.expiryDate);
    formData.set("frontImage", await toPngFile(payload.frontImage, "front.png"));
    formData.set("backImage", await toPngFile(payload.backImage, "back.png"));
    return apiRequest<UserDocument>("/users/me/kyc-documents", {
      method: "POST",
      body: formData,
    });
  }

  const [frontImageUrl, backImageUrl] = await Promise.all([
    readMockImage(payload.frontImage),
    readMockImage(payload.backImage),
  ]);
  return withMockStorageLock(() => {
    const docs = getDemoDocuments();
    if (docs.some((doc) => doc.userId === user.id && doc.docType === payload.docType &&
      (doc.verificationStatus === "PENDING" || (doc.verificationStatus === "APPROVED" && (!doc.expiryDate || doc.expiryDate >= today))))) {
      throw new Error("Loại giấy tờ này đang chờ duyệt hoặc đã được xác minh và còn hạn.");
    }
    const newDoc: UserDocument = {
      docType: payload.docType, docNumber, frontImageUrl, backImageUrl, expiryDate: payload.expiryDate,
      id: docs.reduce((next, doc) => Math.max(next, doc.id + 1), Date.now()),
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
  if (!DEMO_MODE) {
    await apiRequest<UserDocument>(`/admin/kyc-documents/${docId}/review`, {
      method: "PATCH",
      body: JSON.stringify({ status, rejectionReason: rejectionReason?.trim() }),
    });
    return;
  }
  return withMockStorageLock(() => {
    const docs = getDemoDocuments();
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

async function toPngFile(file: File, name: string): Promise<File> {
  if (!file.size || file.size > 8 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Chọn ảnh JPG, PNG hoặc WebP tối đa 8 MB.");
  }
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error("Không thể đọc ảnh đã chọn.");
  }
  try {
    if (image.width > 4000 || image.height > 4000 || image.width * image.height > 16_000_000) {
      throw new Error("Kích thước ảnh vượt quá giới hạn hỗ trợ.");
    }
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Trình duyệt không thể xử lý ảnh.");
    context.drawImage(image, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Không thể chuyển đổi ảnh.")), "image/png");
    });
    if (blob.size > 8 * 1024 * 1024) throw new Error("Ảnh sau khi xử lý vượt quá 8 MB.");
    return new File([blob], name, { type: "image/png" });
  } finally {
    image.close();
  }
}

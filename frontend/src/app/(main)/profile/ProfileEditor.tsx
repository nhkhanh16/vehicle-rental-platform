"use client";

import Image from "next/image";
import { UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import type { User } from "@/types/rental";

const fieldClass = "min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700";

export default function ProfileEditor({ user }: { user: User }) {
  const { saveProfile } = useAuth();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File>();
  const avatar = removeAvatar ? null : user.avatarUrl;
  const avatarSrc = avatar?.startsWith("/api/v1/") ? avatar.replace("/api/v1/", "/api/backend/") : avatar;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSaving(true);
    setError("");
    try {
      await saveProfile({
        fullName: String(fields.get("fullName") ?? ""),
        email: String(fields.get("email") ?? ""),
        phone: String(fields.get("phone") ?? ""),
        deliveryAddress: String(fields.get("deliveryAddress") ?? ""),
        avatar: avatarFile,
        removeAvatar,
      });
      setAvatarFile(undefined);
      setRemoveAvatar(false);
      const avatarInput = form.elements.namedItem("avatar");
      if (avatarInput instanceof HTMLInputElement) avatarInput.value = "";
      showToast("Đã lưu thông tin hồ sơ.", "success");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể lưu hồ sơ.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form id="contact-details" onSubmit={handleSubmit} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-base font-bold text-slate-900">Thông tin cá nhân</h2>
      <fieldset disabled={saving} className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-50 text-emerald-800">
            {avatarSrc ? (
              <Image src={avatarSrc} alt="Ảnh đại diện" width={64} height={64} unoptimized
                className="h-full w-full object-cover" />
            ) : <UserRound className="h-7 w-7" aria-hidden="true" />}
          </div>
          <div className="min-w-0 space-y-1">
            <label htmlFor="profile-avatar" className="block text-sm font-medium text-slate-800">Ảnh đại diện</label>
            <input
              id="profile-avatar" name="avatar" type="file" accept="image/jpeg,image/png"
              aria-describedby="profile-avatar-hint"
              onChange={(event) => {
                setAvatarFile(event.target.files?.[0]);
                if (event.target.files?.length) setRemoveAvatar(false);
              }}
              className="block min-h-11 w-full max-w-full text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border file:border-slate-300 file:bg-white file:px-3 file:text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
            />
            <p id="profile-avatar-hint" className="text-xs text-slate-600">JPG hoặc PNG, tối đa 8 MB.</p>
            {user.avatarUrl && !avatarFile && (
              <button type="button" onClick={() => setRemoveAvatar(!removeAvatar)}
                className="min-h-11 text-sm font-medium text-slate-700 underline focus-visible:outline-2 focus-visible:outline-emerald-700">
                {removeAvatar ? "Giữ ảnh đại diện" : "Xóa ảnh đại diện"}
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-medium text-slate-800">
            <span>Họ và tên</span>
            <input name="fullName" defaultValue={user.fullName} autoComplete="name" maxLength={120} required className={fieldClass} />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-800">
            <span>Số điện thoại</span>
            <input name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={user.phone ?? ""}
              pattern="0[0-9]{9}" maxLength={10} required={Boolean(user.phone) || user.authProvider === "LOCAL"}
              aria-describedby="profile-phone-hint" className={fieldClass} />
            <span id="profile-phone-hint" className="block text-xs font-normal text-slate-600">
              Cần số điện thoại để đặt xe.{user.authProvider === "LOCAL" && " Số mới cũng dùng để đăng nhập."}
            </span>
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-800">
            <span>Email liên hệ</span>
            <input name="email" type="email" autoComplete="email" maxLength={150}
              defaultValue={user.email ?? ""} className={fieldClass} />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-800">
            <span>Địa chỉ giao xe mặc định</span>
            <input name="deliveryAddress" autoComplete="street-address" maxLength={300}
              defaultValue={user.deliveryAddress ?? ""} className={fieldClass} />
            <span className="block text-xs font-normal text-slate-600">GoRide điền sẵn địa chỉ này khi bạn chọn giao xe tận nơi.</span>
          </label>
        </div>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <button type="submit" className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-800 focus-visible:outline-offset-2 disabled:opacity-60">
          {saving ? "Đang lưu..." : "Lưu thông tin"}
        </button>
      </fieldset>
    </form>
  );
}

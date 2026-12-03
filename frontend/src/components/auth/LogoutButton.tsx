"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";

export default function LogoutButton({
  className,
  showLabel = false,
  redirectTo = "/",
}: {
  className: string;
  showLabel?: boolean;
  redirectTo?: string;
}) {
  const { logout } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    try {
      await logout();
      router.replace(redirectTo);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Đăng xuất thất bại.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      aria-label="Đăng xuất"
      title="Đăng xuất"
      className={className}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      {showLabel && <span>Đăng xuất</span>}
    </button>
  );
}

"use client";

import { usePathname } from "next/navigation";
import AdminAccess from "@/components/auth/AdminAccess";
import AdminSidebar from "@/components/layout/AdminSidebar";

export default function AdminLayoutShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  return (
    <AdminAccess>
      <div className="flex min-h-screen flex-col bg-[#f1f8f4] md:flex-row">
        <AdminSidebar />
        <main className="min-w-0 flex-1 p-4 sm:p-5 md:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </AdminAccess>
  );
}

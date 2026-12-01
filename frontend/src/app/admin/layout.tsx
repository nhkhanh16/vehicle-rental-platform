import { Suspense } from "react";
import AdminAccess from "@/components/auth/AdminAccess";
import AdminSidebar from "@/components/layout/AdminSidebar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminAccess>
      <div className="flex min-h-screen flex-col bg-zinc-50 md:flex-row">
        <Suspense fallback={<div className="w-full bg-white md:w-60" />}>
          <AdminSidebar />
        </Suspense>
        <main className="flex-1 p-5 md:p-8">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    </AdminAccess>
  );
}

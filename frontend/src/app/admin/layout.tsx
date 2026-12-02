import { Suspense } from "react";
import AdminLayoutShell from "@/components/layout/AdminLayoutShell";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
      <AdminLayoutShell>{children}</AdminLayoutShell>
    </Suspense>
  );
}

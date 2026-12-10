"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import SignInRequired from "@/components/auth/SignInRequired";
import { useAuth } from "@/components/providers/AuthProvider";
import { verifyAdminPayoutVnpayReturn, type VnpayResultResponse } from "@/services/bookingService";
import { formatVND } from "@/utils/format";

function PayoutReturnContent() {
  const { user, ready } = useAuth();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const [result, setResult] = useState<VnpayResultResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || !user || user.role !== "ADMIN" || !queryString) return;
    const controller = new AbortController();
    verifyAdminPayoutVnpayReturn(queryString, controller.signal)
      .then((data) => {
        setResult(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Không thể xác thực giao dịch chi trả VNPay.");
        }
      });
    return () => controller.abort();
  }, [ready, user, queryString]);

  if (!ready) return <p className="p-10 text-center text-sm text-slate-600" role="status">Đang kiểm tra đăng nhập...</p>;
  if (!user) return <SignInRequired next={`/payments/payout-return?${queryString}`} />;
  if (user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg px-4 py-14 text-center">
        <p className="text-sm text-rose-700">Chỉ ADMIN mới có quyền xác thực kết quả chi trả.</p>
        <Link href="/" className="mt-4 inline-block text-sm font-medium text-emerald-700 underline">
          Về trang chủ
        </Link>
      </div>
    );
  }
  if (!queryString) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14 text-center">
        <p className="text-sm text-slate-600">Không có dữ liệu giao dịch VNPay.</p>
        <Link href="/admin/payments" className="mt-4 inline-block text-sm font-medium text-emerald-700 underline">
          Về Quản lý dòng tiền
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto my-10 max-w-lg rounded-2xl border border-rose-200 bg-white p-6 text-center">
        <XCircle className="mx-auto h-10 w-10 text-rose-600" />
        <h1 className="mt-3 text-lg font-bold text-slate-900">Xác thực chi trả thất bại</h1>
        <p className="mt-2 text-sm text-rose-700">{error}</p>
        <Link href="/admin/payments" className="mt-5 inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white">
          Quay lại Quản lý dòng tiền
        </Link>
      </div>
    );
  }

  if (!result) {
    return <p className="p-10 text-center text-sm text-slate-600" role="status">Đang xác thực giao dịch chi trả VNPay...</p>;
  }

  const success = result.paymentStatus === "COMPLETED";

  return (
    <div className="mx-auto my-10 max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center">
      {success ? (
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
      ) : (
        <XCircle className="mx-auto h-12 w-12 text-rose-600" />
      )}
      <h1 className="mt-3 text-xl font-bold text-slate-900">
        {success ? "Chi trả chủ xe thành công" : "Chi trả chưa hoàn tất"}
      </h1>
      <p className="mt-2 text-sm text-slate-600">{result.message}</p>
      <dl className="mt-5 space-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm">
        <div className="flex justify-between">
          <dt className="text-slate-500">Mã tham chiếu</dt>
          <dd className="font-mono font-medium text-slate-900">{result.txnRef}</dd>
        </div>
        {result.gatewayTransactionId && (
          <div className="flex justify-between">
            <dt className="text-slate-500">Mã giao dịch VNPay</dt>
            <dd className="font-mono font-medium text-slate-900">{result.gatewayTransactionId}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-slate-500">Số tiền chi trả</dt>
          <dd className="font-bold text-slate-900">{formatVND(result.amount)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Mã phản hồi</dt>
          <dd className="font-mono text-slate-900">{result.responseCode || "—"}</dd>
        </div>
      </dl>
      <div className="mt-6 flex justify-center">
        <Link
          href="/admin/payments"
          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
        >
          Quay lại Quản lý dòng tiền
        </Link>
      </div>
    </div>
  );
}

export default function VnpayPayoutReturnPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-slate-600">Đang tải...</p>}>
      <PayoutReturnContent />
    </Suspense>
  );
}

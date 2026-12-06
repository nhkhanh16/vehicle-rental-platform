"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import SignInRequired from "@/components/auth/SignInRequired";
import { useAuth } from "@/components/providers/AuthProvider";
import { verifyVnpayReturn, type VnpayResultResponse } from "@/services/bookingService";
import { formatVND } from "@/utils/format";

function VnpayReturnContent() {
  const { user, ready } = useAuth();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const [result, setResult] = useState<VnpayResultResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || !user || !queryString) return;
    const controller = new AbortController();
    verifyVnpayReturn(queryString, controller.signal)
      .then((data) => {
        setResult(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Không thể xác thực kết quả thanh toán VNPay.");
        }
      });
    return () => controller.abort();
  }, [ready, user, queryString]);

  if (!ready) return <p className="p-10 text-center text-sm text-slate-600" role="status">Đang kiểm tra đăng nhập...</p>;
  if (!user) return <SignInRequired next={`/payments/vnpay-return?${queryString}`} />;
  if (!queryString) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14 text-center">
        <p className="text-sm text-slate-600">Không có dữ liệu giao dịch VNPay.</p>
        <Link href="/bookings" className="mt-4 inline-block text-sm font-medium text-emerald-700 underline">
          Về chuyến đi của tôi
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-6 text-center my-10">
        <XCircle className="mx-auto h-10 w-10 text-rose-600" />
        <h1 className="mt-3 text-lg font-bold text-slate-900">Xác thực thanh toán thất bại</h1>
        <p className="mt-2 text-sm text-rose-700">{error}</p>
        <Link href="/bookings" className="mt-5 inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white">
          Về chuyến đi của tôi
        </Link>
      </div>
    );
  }

  if (!result) {
    return <p className="p-10 text-center text-sm text-slate-600" role="status">Đang xác thực giao dịch VNPay...</p>;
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
        {success ? "Thanh toán cọc thành công" : "Thanh toán chưa hoàn tất"}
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
          <dt className="text-slate-500">Số tiền cọc</dt>
          <dd className="font-bold text-slate-900">{formatVND(result.amount)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Mã phản hồi</dt>
          <dd className="font-mono text-slate-900">{result.responseCode || "—"}</dd>
        </div>
      </dl>
      <div className="mt-6 flex justify-center gap-3">
        <Link
          href={`/bookings/${result.bookingId}`}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
        >
          Xem chi tiết đơn thuê
        </Link>
        <Link
          href="/bookings"
          className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Danh sách chuyến đi
        </Link>
      </div>
    </div>
  );
}

export default function VnpayReturnPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-slate-600">Đang tải...</p>}>
      <VnpayReturnContent />
    </Suspense>
  );
}

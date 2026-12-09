"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, FileDown, Phone } from "lucide-react";
import SignInRequired from "@/components/auth/SignInRequired";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import {
  canCancelBooking, cancelBooking, confirmHandover, createContract, createReview,
  createVnpayPayment, getBookingDetails, getBookingRole, getHandoverType, getPaymentConfig,
  quickMockPayment, saveHandover, signContract,
} from "@/services/bookingService";
import type { BookingDetail } from "@/services/bookingService";
import type { User } from "@/types/rental";
import { DEMO_MODE } from "@/services/demoMode";
import { rentalTime } from "@/utils/rentalTime";
import {
  BOOKING_STATUS_META, CONTRACT_STATUS_LABELS, formatDateTime, formatVND,
} from "@/utils/format";

const inputClass = "w-full rounded-xl border border-slate-300 px-3 py-2 text-sm";
const buttonClass = "rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50";
const contractButtonClass = "min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
    <h2 className="font-bold text-slate-900">{title}</h2>
    {children}
  </section>;
}

function BookingDetailContent() {
  const { id } = useParams<{ id: string }>();
  const { user, ready } = useAuth();
  const hydrated = useBrowserStorage();
  const bookingId = Number(id);
  const requestKey = `${user?.id ?? ""}:${bookingId}`;
  const [result, setResult] = useState<{ key: string; detail: BookingDetail | null; error?: string }>();

  useEffect(() => {
    if (!ready || !hydrated || !user || !Number.isSafeInteger(bookingId) || bookingId < 1) return;
    const controller = new AbortController();
    getBookingDetails(bookingId, user, controller.signal)
      .then((detail) => setResult({ key: requestKey, detail }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, detail: null, error: error instanceof Error ? error.message : "Không tải được chi tiết chuyến đi." });
        }
      });
    return () => controller.abort();
  }, [bookingId, ready, hydrated, user, requestKey]);

  const loading = Boolean(user && Number.isSafeInteger(bookingId) && bookingId > 0 && result?.key !== requestKey);
  const detail = result?.key === requestKey ? result.detail : null;

  if (!ready || !hydrated) return <p className="p-8 text-center" role="status">Đang tải chi tiết chuyến đi...</p>;
  if (!user) return <SignInRequired next={`/bookings/${id}`} />;
  if (!Number.isSafeInteger(bookingId) || bookingId < 1) return <p className="p-8 text-center text-sm text-slate-600">Không tìm thấy đơn đặt xe của bạn.</p>;
  if (loading) return <p className="p-8 text-center" role="status">Đang tải chi tiết chuyến đi...</p>;
  if (result?.key === requestKey && result.error) return <p className="p-8 text-center text-sm text-rose-700" role="alert">Không tải được chuyến đi: {result.error}</p>;
  if (!detail) return (
    <div className="mx-auto max-w-4xl px-4 py-14 text-center text-sm text-slate-600">
      <p>Không tìm thấy đơn đặt xe của bạn.</p>
      <Link href="/bookings" className="mt-3 inline-block font-medium text-emerald-700 underline">Về chuyến đi của tôi</Link>
    </div>
  );
  return <BookingManager key={`${user.id}:${id}`} user={user} detail={detail} />;
}

function BookingManager({ user, detail }: { user: User; detail: BookingDetail }) {
  const [currentDetail, setCurrentDetail] = useState(detail);
  const { booking, contract, handovers, review } = currentDetail;
  const role = getBookingRole(booking, user);
  const { showToast } = useToast();
  const [currentReview, setCurrentReview] = useState(review);
  const [updating, setUpdating] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [vnpayEnabled, setVnpayEnabled] = useState(false);
  const [payingVnpay, setPayingVnpay] = useState(false);
  const [elapsedDeadline, setElapsedDeadline] = useState<number>();
  const deadline = booking.holdExpiresAt ? rentalTime(booking.holdExpiresAt) : NaN;
  const isAwaitingDeposit = !DEMO_MODE && booking.status === "PENDING_PAYMENT";
  const canPayDeposit = isAwaitingDeposit && booking.holdActive === true &&
    Number.isFinite(deadline) && elapsedDeadline !== deadline;

  useEffect(() => {
    if (!canPayDeposit) return;
    const timeout = window.setTimeout(() => setElapsedDeadline(deadline), Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [canPayDeposit, deadline]);

  useEffect(() => {
    if (!canPayDeposit || role !== "RENTER") return;
    const controller = new AbortController();
    getPaymentConfig(controller.signal)
      .then((cfg) => setVnpayEnabled(cfg.vnpayEnabled))
      .catch(() => {
        if (!controller.signal.aborted) setVnpayEnabled(false);
      });
    return () => controller.abort();
  }, [canPayDeposit, role]);

  function canStartPayment() {
    if (!canPayDeposit || role !== "RENTER" || payingVnpay || updating) return false;
    if (Date.now() < deadline) return true;
    setElapsedDeadline(deadline);
    return false;
  }

  async function handleVnpayCheckout() {
    if (!canStartPayment()) return;
    setPayingVnpay(true);
    try {
      const res = await createVnpayPayment(booking.id);
      window.location.href = res.paymentUrl;
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không tạo được liên kết thanh toán VNPay.", "error");
      await refreshAfterPaymentError();
      setPayingVnpay(false);
    }
  }

  function handleQuickMockPayment() {
    if (!canStartPayment()) return;
    void run(async () => {
      try {
        await quickMockPayment(booking.id);
      } catch (error) {
        await refreshAfterPaymentError();
        throw error;
      }
    }, "Đã thanh toán cọc nhanh (Test) và xác nhận đơn.");
  }
  const expiredHold = isAwaitingDeposit && !canPayDeposit;
  const statusMeta = expiredHold
    ? { label: "Hết hạn giữ chỗ", className: "bg-slate-100 text-slate-700" }
    : BOOKING_STATUS_META[booking.status];
  const nextHandover = getHandoverType(booking, contract);
  const pendingHandover = handovers.find((record) => record.handoverType === nextHandover);
  const canAgree = booking.status === "CONFIRMED" && contract && contract.status !== "VOIDED" &&
    !(role === "HOST" ? contract.hostConfirmedAt : contract.renterConfirmedAt);
  const canSeeContact = contract?.status === "SIGNED" &&
    (booking.status === "CONFIRMED" || booking.status === "IN_PROGRESS");
  const counterpartPhone = canSeeContact ? contract.counterpartPhone : undefined;
  const counterpartLabel = role === "HOST" ? "khách thuê" : "chủ xe";

  async function reloadDetail() {
    const updated = await getBookingDetails(booking.id, user);
    if (updated) {
      setCurrentDetail(updated);
      setCurrentReview(updated.review);
    }
  }

  async function refreshAfterPaymentError() {
    try {
      await reloadDetail();
    } catch {
      // Preserve the original payment error if the booking cannot be refreshed.
    }
  }

  async function run(action: () => Promise<unknown>, message: string) {
    if (updating) return;
    setUpdating(true);
    try {
      await action();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể cập nhật chuyến đi.", "error");
      setUpdating(false);
      return;
    }
    try {
      await reloadDetail();
      showToast(message);
      setConfirmCancel(false);
    } catch (error) {
      showToast(`Đã gửi cập nhật nhưng không tải lại được chuyến đi: ${error instanceof Error ? error.message : "lỗi không xác định"}`, "error");
    } finally {
      setUpdating(false);
    }
  }

  function submitHandover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nextHandover) return;
    const form = new FormData(event.currentTarget);
    void run(() => saveHandover(booking.id, user, {
      handoverType: nextHandover,
      odoReading: Number(form.get("odo")),
      fuelLevelPct: Number(form.get("fuel")),
      conditionNotes: String(form.get("notes")),
    }), "Đã gửi biên bản cho khách thuê xác nhận.");
  }

  function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      await createReview(booking.id, user, Number(form.get("rating")), String(form.get("comment")));
    }, "Đã gửi đánh giá chuyến đi.");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <Link href="/bookings" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Chuyến đi của tôi
      </Link>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-slate-500">{booking.bookingCode}</p>
            <h1 className="text-xl font-bold text-slate-900">{booking.vehicleTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">{formatDateTime(booking.pickupTime)} → {formatDateTime(booking.returnTime)}</p>
            <p className="mt-1 text-sm text-slate-600">{booking.licensePlate ? `Biển số ${booking.licensePlate} · ` : ""}{role === "HOST" ? booking.renterName : booking.hostName}</p>
            {counterpartPhone && (
              <a href={`tel:${counterpartPhone}`}
                aria-label={`Gọi ${counterpartLabel} theo số ${counterpartPhone}`}
                className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
                <Phone className="h-4 w-4" aria-hidden="true" />
                Gọi {counterpartLabel} · {counterpartPhone}
              </a>
            )}
            {booking.status === "CONFIRMED" && !canSeeContact && contract?.status !== "VOIDED" && (
              <p id="contract-phone-notice" className="mt-1 text-sm text-slate-600">
                Số điện thoại sẽ được hiển thị sau khi cả hai bên đồng ý hợp đồng.
              </p>
            )}
            {canSeeContact && !counterpartPhone && (
              <p className="mt-1 text-sm text-slate-600">{role === "HOST" ? "Khách thuê" : "Chủ xe"} chưa có số điện thoại.</p>
            )}
            {booking.deliveryAddress && <p className="mt-1 text-sm text-slate-600">Giao xe tại {booking.deliveryAddress}</p>}
            {booking.pickupAddress && <p className="mt-1 text-sm text-slate-600">Địa chỉ nhận xe: {booking.pickupAddress}</p>}
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusMeta.className}`}>{statusMeta.label}</span>
        </div>
        <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
          <div><dt className="text-slate-600">Tổng tiền</dt><dd className="font-bold">{formatVND(booking.totalAmount)}</dd></div>
          <div><dt className="text-slate-600">{DEMO_MODE ? "Cọc giữ chỗ mô phỏng" : "Tiền cọc theo đơn"}</dt><dd className="font-bold">{formatVND(booking.onlineHoldAmount)}</dd></div>
          <div><dt className="text-slate-600">{DEMO_MODE ? "Còn lại khi nhận xe" : "Phần còn lại theo đơn"}</dt><dd className="font-bold">{formatVND(booking.directPayAmount)}</dd></div>
        </dl>
        {booking.promotionCode && <p className="mt-3 text-sm text-emerald-800">
          Mã ưu đãi <strong>{booking.promotionCode}</strong> · Giảm {formatVND(booking.discountAmount)}
        </p>}
        {expiredHold && (
          <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <p>Thời gian giữ chỗ đã hết{booking.holdExpiresAt ? ` lúc ${formatDateTime(booking.holdExpiresAt)}` : ""}.</p>
            {role === "RENTER" && <Link href={`/vehicles/${booking.vehicleId}`}
              className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-3 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
              Chọn lại lịch thuê
            </Link>}
          </div>
        )}
        {canPayDeposit && (
          role === "RENTER" ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              <p>Thanh toán cọc {formatVND(booking.onlineHoldAmount)} trước {formatDateTime(booking.holdExpiresAt ?? "")}.</p>
              <div className="flex flex-wrap gap-2">
                {vnpayEnabled && (
                  <button
                    type="button"
                    disabled={payingVnpay || updating}
                    onClick={handleVnpayCheckout}
                    className={buttonClass}
                  >
                    {payingVnpay ? "Đang chuyển sang VNPay..." : "Thanh toán cọc qua VNPay"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={payingVnpay || updating}
                  onClick={handleQuickMockPayment}
                  className="rounded-xl border border-emerald-700 bg-white px-3.5 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                >
                  Thanh toán nhanh (Test)
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              Đơn đang chờ khách thuê thanh toán cọc; hợp đồng và bàn giao sẽ khả dụng sau khi đơn được xác nhận.
            </p>
          )
        )}
        {canCancelBooking(booking, user) && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            {confirmCancel ? <>
              <p>Hủy đơn và giải phóng lịch giữ xe?</p>
              <button type="button" disabled={updating} className="font-semibold text-rose-700 underline disabled:opacity-50"
                onClick={() => run(() => cancelBooking(booking.id, user), "Đã hủy đơn đặt xe.")}>Xác nhận hủy đơn</button>
              <button type="button" disabled={updating} onClick={() => setConfirmCancel(false)}>Giữ đơn</button>
            </> : <button type="button" className="font-semibold text-rose-700 underline" onClick={() => setConfirmCancel(true)}>Hủy đơn</button>}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {contract && <Section title="Hợp đồng thuê xe">
          <p className="text-sm text-slate-700">{contract.contractCode} · {CONTRACT_STATUS_LABELS[contract.status]}</p>
          <p className="text-sm text-slate-600">{contract.collateralNote}</p>
          <ul className="space-y-1 text-sm text-slate-700">
            <li>Chủ xe {contract.hostConfirmedAt ? "đã đồng ý" : "chưa đồng ý"}</li>
            <li>Khách thuê {contract.renterConfirmedAt ? "đã đồng ý" : "chưa đồng ý"}</li>
          </ul>
          <div className="flex flex-wrap gap-2">
            {canAgree && <button type="button" disabled={updating} className={contractButtonClass}
              aria-describedby="contract-phone-notice"
              onClick={() => run(() => signContract(booking.id, user), "Bạn đã đồng ý hợp đồng.")}>Đồng ý hợp đồng</button>}
            {!DEMO_MODE && (
              <a href={`/api/backend/bookings/${booking.id}/contract/pdf`}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
                <FileDown className="h-4 w-4" aria-hidden="true" /> Tải hợp đồng PDF
              </a>
            )}
          </div>
        </Section>}
        {!contract && booking.status === "CONFIRMED" && role === "HOST" && <Section title="Hợp đồng thuê xe">
          <p className="text-sm text-slate-600">Tạo hợp đồng để hai bên xem và đồng ý trước khi giao nhận xe.</p>
          <button type="button" disabled={updating} className={buttonClass}
            onClick={() => run(() => createContract(booking.id, user, "MOTORBIKE_AND_REG", "Xe máy và đăng ký xe hoặc tiền mặt theo thỏa thuận."), "Đã tạo hợp đồng.")}>
            Tạo hợp đồng
          </button>
        </Section>}

        <Section title="Biên bản giao nhận">
          {!handovers.length && !nextHandover && <p className="text-sm text-slate-600">Chủ xe có thể lập biên bản sau khi hai bên đồng ý hợp đồng.</p>}
          {handovers.map((record) => (
            <div key={record.id} className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              <p className="font-semibold">{record.handoverType === "CHECK_IN" ? "Giao xe" : "Trả xe"}</p>
              <p>{record.odoReading.toLocaleString("vi-VN")} km · Nhiên liệu {record.fuelLevelPct}%</p>
              {record.conditionNotes && <p>{record.conditionNotes}</p>}
              <p>{record.renterConfirmedAt ? "Hai bên đã xác nhận" : "Chờ khách thuê xác nhận"}</p>
              {role === "RENTER" && record === pendingHandover && !record.renterConfirmedAt && (
                <button type="button" className={buttonClass} disabled={updating}
                  onClick={() => run(() => confirmHandover(booking.id, user, record.id), "Đã xác nhận biên bản.")}>
                  Xác nhận {record.handoverType === "CHECK_IN" ? "nhận xe" : "trả xe"}
                </button>
              )}
            </div>
          ))}
          {nextHandover === "CHECK_IN" && role === "HOST" && !pendingHandover && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Trước khi nhập thông tin bàn giao xe, vui lòng đối chiếu số CCCD và bằng lái ghi trong hợp đồng với giấy tờ bản gốc của khách thuê.
            </p>
          )}
          {nextHandover && !pendingHandover && (role === "HOST" ? (
            <form key={nextHandover} onSubmit={submitHandover} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">ODO (km)<input className={inputClass} name="odo" type="number" min={nextHandover === "CHECK_OUT" ? handovers[0]?.odoReading ?? 0 : 0} required /></label>
                <label className="text-sm">Nhiên liệu (%)<input className={inputClass} name="fuel" type="number" min={0} max={100} required /></label>
              </div>
              <label className="block text-sm">Tình trạng xe<textarea className={inputClass} name="notes" rows={2} maxLength={500} /></label>
              <button type="submit" className={buttonClass} disabled={updating}>
                {nextHandover === "CHECK_IN" ? "Xác nhận đã giao" : "Xác nhận đã trả"}
              </button>
            </form>
          ) : <p className="text-sm text-slate-600">Chờ chủ xe lập biên bản.</p>)}
        </Section>

        {(review || (booking.status === "COMPLETED" && role === "RENTER")) && <Section title="Đánh giá chuyến đi">
          {currentReview ? <div className="text-sm text-slate-700"><p className="font-semibold">{currentReview.rating}/5 sao</p><p>{currentReview.comment}</p></div> : (
            <form onSubmit={submitReview} className="space-y-3">
              <label className="block text-sm">Điểm đánh giá
                <select name="rating" className={inputClass} defaultValue={5}>{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} sao</option>)}</select>
              </label>
              <label className="block text-sm">Nhận xét<textarea name="comment" className={inputClass} rows={3} required maxLength={500} /></label>
              <button type="submit" className={buttonClass} disabled={updating}>Gửi đánh giá</button>
            </form>
          )}
        </Section>}
      </div>
    </div>
  );
}

export default function BookingDetailPage() {
  return <Suspense fallback={<p className="p-8 text-center" role="status">Đang tải chi tiết chuyến đi...</p>}>
    <BookingDetailContent />
  </Suspense>;
}

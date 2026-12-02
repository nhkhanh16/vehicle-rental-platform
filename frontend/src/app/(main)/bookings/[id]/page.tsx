"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import SignInRequired from "@/components/auth/SignInRequired";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import {
  canCancelBooking, cancelBooking, confirmHandover, createDispute, createReview,
  getBookingDetails, getBookingRole, getHandoverType, saveHandover, signContract,
} from "@/services/bookingService";
import type { IncidentType, User } from "@/types/rental";
import {
  BOOKING_STATUS_META, CONTRACT_STATUS_LABELS, INCIDENT_TYPE_LABELS,
  RESOLUTION_LABELS, formatDateTime, formatVND,
} from "@/utils/format";

const inputClass = "w-full rounded-xl border border-slate-300 px-3 py-2 text-sm";
const buttonClass = "rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50";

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

  if (!ready || !hydrated) return <p className="p-8 text-center" role="status">Đang tải chi tiết chuyến đi...</p>;
  if (!user) return <SignInRequired next={`/bookings/${id}`} />;
  const detail = getBookingDetails(Number(id), user);
  if (!detail) return (
    <div className="mx-auto max-w-4xl px-4 py-14 text-center text-sm text-slate-600">
      <p>Không tìm thấy đơn đặt xe của bạn.</p>
      <Link href="/bookings" className="mt-3 inline-block font-medium text-emerald-700 underline">Về chuyến đi của tôi</Link>
    </div>
  );
  return <BookingManager key={`${user.id}:${id}`} user={user} detail={detail} />;
}

function BookingManager({ user, detail }: { user: User; detail: NonNullable<ReturnType<typeof getBookingDetails>> }) {
  const { booking, contract, handovers, disputes, review } = detail;
  const role = getBookingRole(booking, user);
  const { showToast } = useToast();
  const [updating, setUpdating] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showDispute, setShowDispute] = useState(false);
  const statusMeta = BOOKING_STATUS_META[booking.status];
  const nextHandover = getHandoverType(booking, contract);
  const pendingHandover = handovers.find((record) => record.handoverType === nextHandover);
  const canSign = booking.status === "CONFIRMED" && contract &&
    !(role === "HOST" ? contract.hostConfirmedAt : contract.renterConfirmedAt);
  const canReport = booking.status === "IN_PROGRESS" || booking.status === "COMPLETED";

  async function run(action: () => Promise<unknown>, message: string) {
    if (updating) return;
    setUpdating(true);
    try {
      await action();
      showToast(message);
      setConfirmCancel(false);
      setShowDispute(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể cập nhật chuyến đi.", "error");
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

  function submitDispute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(() => createDispute(booking.id, user, {
      incidentType: form.get("incident") as IncidentType,
      description: String(form.get("description")),
      proposedAmount: Number(form.get("amount")),
    }), "Đã gửi báo cáo sự cố.");
  }

  function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(() => createReview(booking.id, user, Number(form.get("rating")), String(form.get("comment"))),
      "Đã gửi đánh giá chuyến đi.");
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
            <p className="mt-1 text-sm text-slate-600">Biển số {booking.licensePlate} · {role === "HOST" ? booking.renterName : booking.hostName}</p>
            {booking.deliveryAddress && <p className="mt-1 text-sm text-slate-600">Giao xe tại {booking.deliveryAddress}</p>}
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusMeta.className}`}>{statusMeta.label}</span>
        </div>
        <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
          <div><dt className="text-slate-600">Tổng tiền</dt><dd className="font-bold">{formatVND(booking.totalAmount)}</dd></div>
          <div><dt className="text-slate-600">Cọc giữ chỗ mô phỏng</dt><dd className="font-bold">{formatVND(booking.onlineHoldAmount)}</dd></div>
          <div><dt className="text-slate-600">Còn lại khi nhận xe</dt><dd className="font-bold">{formatVND(booking.directPayAmount)}</dd></div>
        </dl>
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
            <li>Chủ xe {contract.hostConfirmedAt ? "đã ký" : "chưa ký"}</li>
            <li>Khách thuê {contract.renterConfirmedAt ? "đã ký" : "chưa ký"}</li>
          </ul>
          {canSign && <button type="button" disabled={updating} className={buttonClass}
            onClick={() => run(() => signContract(booking.id, user), "Đã xác nhận hợp đồng.")}>Ký hợp đồng</button>}
        </Section>}

        <Section title="Biên bản giao nhận">
          {!handovers.length && !nextHandover && <p className="text-sm text-slate-600">Biên bản có thể lập sau khi hai bên ký hợp đồng.</p>}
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
          {nextHandover && !pendingHandover && (role === "HOST" ? (
            <form key={nextHandover} onSubmit={submitHandover} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">ODO (km)<input className={inputClass} name="odo" type="number" min={nextHandover === "CHECK_OUT" ? handovers[0]?.odoReading ?? 0 : 0} required /></label>
                <label className="text-sm">Nhiên liệu (%)<input className={inputClass} name="fuel" type="number" min={0} max={100} required /></label>
              </div>
              <label className="block text-sm">Tình trạng xe<textarea className={inputClass} name="notes" rows={2} maxLength={500} /></label>
              <button type="submit" className={buttonClass} disabled={updating}>Lập biên bản {nextHandover === "CHECK_IN" ? "giao xe" : "trả xe"}</button>
            </form>
          ) : <p className="text-sm text-slate-600">Chờ chủ xe lập biên bản.</p>)}
        </Section>

        {(canReport || disputes.length > 0) && <Section title="Báo cáo sự cố">
          {disputes.map((entry) => (
            <div key={entry.id} className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              <p className="font-semibold">{INCIDENT_TYPE_LABELS[entry.incidentType]}</p>
              <p>{entry.description}</p>
              <p>{entry.resolutionMethod ? `${RESOLUTION_LABELS[entry.resolutionMethod]} · ${formatVND(entry.agreedAmount ?? 0)}` : "Chờ bộ phận hỗ trợ xử lý"}</p>
            </div>
          ))}
          {canReport && (showDispute ? (
            <form onSubmit={submitDispute} className="space-y-3">
              <label className="block text-sm">Loại sự cố
                <select name="incident" className={inputClass}>{Object.entries(INCIDENT_TYPE_LABELS).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select>
              </label>
              <label className="block text-sm">Số tiền đề xuất (₫)<input className={inputClass} name="amount" type="number" min={0} defaultValue={0} required /></label>
              <label className="block text-sm">Mô tả<textarea className={inputClass} name="description" rows={3} required maxLength={1000} /></label>
              <div className="flex gap-3"><button type="submit" className={buttonClass} disabled={updating}>Gửi báo cáo</button>
                <button type="button" disabled={updating} onClick={() => setShowDispute(false)} className="text-sm text-slate-700">Hủy</button></div>
            </form>
          ) : <button type="button" className={buttonClass} disabled={updating} onClick={() => setShowDispute(true)}>Báo cáo sự cố</button>)}
        </Section>}

        {(review || (booking.status === "COMPLETED" && role === "RENTER")) && <Section title="Đánh giá chuyến đi">
          {review ? <div className="text-sm text-slate-700"><p className="font-semibold">{review.rating}/5 sao</p><p>{review.comment}</p></div> : (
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

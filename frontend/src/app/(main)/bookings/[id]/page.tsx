"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ClipboardCheck,
  FileText,
  Star,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import {
  createDispute,
  createHandoverRecord,
  createReview,
  getBookingById,
  getContractByBookingId,
  getHandoversByBookingId,
  signContract,
  updateBookingStatus,
} from "@/services/bookingService";
import {
  Booking,
  HandoverRecord,
  HandoverType,
  IncidentType,
  RentalContract,
} from "@/types/rental";
import {
  BOOKING_STATUS_META,
  CONTRACT_STATUS_LABELS,
  formatDateTime,
  formatVND,
} from "@/utils/format";

function BookingDetailContent() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const bookingId = Number(params.id);

  const [booking, setBooking] = useState<Booking | null>(
    () => getBookingById(bookingId) ?? null
  );
  const [contract, setContract] = useState<RentalContract | null>(
    () => getContractByBookingId(bookingId) ?? null
  );
  const [handovers, setHandovers] = useState<HandoverRecord[]>(() =>
    getHandoversByBookingId(bookingId)
  );

  const [handoverType, setHandoverType] = useState<HandoverType>("CHECK_IN");
  const [odo, setOdo] = useState(18500);
  const [fuel, setFuel] = useState(90);
  const [notes, setNotes] = useState("Xe sạch sẽ, không trầy xước");

  const [incidentType, setIncidentType] =
    useState<IncidentType>("LATE_RETURN");
  const [incidentDesc, setIncidentDesc] = useState("");
  const [proposedAmount, setProposedAmount] = useState(200000);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  function refresh() {
    const b = getBookingById(bookingId);
    if (b) setBooking(b);
    const c = getContractByBookingId(bookingId);
    if (c) setContract(c);
    setHandovers(getHandoversByBookingId(bookingId));
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 text-center text-sm text-slate-500">
        Không tìm thấy đơn đặt xe.
      </div>
    );
  }

  const statusMeta = BOOKING_STATUS_META[booking.status];

  function handleSign(role: "HOST" | "RENTER") {
    signContract(bookingId, role);
    showToast(
      `Đã ký xác nhận hợp đồng (${role === "HOST" ? "Chủ xe" : "Khách thuê"}).`
    );
    refresh();
  }

  function handleHandover(e: FormEvent) {
    e.preventDefault();
    createHandoverRecord({
      bookingId,
      handoverType,
      odoReading: odo,
      fuelLevelPct: fuel,
      conditionNotes: notes,
    });
    if (handoverType === "CHECK_IN") {
      updateBookingStatus(bookingId, "IN_PROGRESS");
    } else {
      updateBookingStatus(bookingId, "COMPLETED");
    }
    showToast(
      `Đã lưu biên bản ${handoverType === "CHECK_IN" ? "giao xe" : "trả xe"}.`
    );
    refresh();
  }

  function handleDispute(e: FormEvent) {
    e.preventDefault();
    if (!booking) return;
    createDispute({
      bookingId,
      bookingCode: booking.bookingCode,
      reportedByName: user?.fullName || booking.renterName,
      incidentType,
      description: incidentDesc,
      proposedAmount,
    });
    updateBookingStatus(bookingId, "DISPUTED");
    setIncidentDesc("");
    showToast("Đã gửi báo cáo sự cố tới bộ phận hỗ trợ.");
    refresh();
  }

  function handleReview(e: FormEvent) {
    e.preventDefault();
    if (!booking) return;
    createReview({
      bookingId,
      vehicleId: booking.vehicleId,
      reviewerName: user?.fullName || booking.renterName,
      rating,
      comment,
    });
    setComment("");
    showToast("Cảm ơn bạn đã gửi đánh giá chuyến đi!");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <Link
        href="/bookings"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Danh sách chuyến đi</span>
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="font-mono text-xs text-slate-500">
              {booking.bookingCode}
            </span>
            <h1 className="text-xl font-bold text-slate-900">
              {booking.vehicleTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {formatDateTime(booking.pickupTime)} →{" "}
              {formatDateTime(booking.returnTime)} • Biển số{" "}
              {booking.licensePlate}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusMeta.className}`}
          >
            {statusMeta.label}
          </span>
        </div>

        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Tổng giá trị đơn</p>
            <p className="font-bold text-slate-900">
              {formatVND(booking.totalAmount)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Đã cọc online</p>
            <p className="font-semibold text-emerald-600">
              {formatVND(booking.onlineHoldAmount)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Trả trực tiếp khi nhận xe</p>
            <p className="font-semibold text-slate-900">
              {formatVND(booking.directPayAmount)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Hợp đồng điện tử */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FileText className="h-4 w-4 text-emerald-600" />
            <span>Hợp đồng thuê xe ({contract?.contractCode})</span>
          </h2>
          {contract && (
            <div className="mt-3 space-y-2 text-sm">
              <p>
                Trạng thái:{" "}
                <span className="font-semibold text-emerald-600">
                  {CONTRACT_STATUS_LABELS[contract.status]}
                </span>
              </p>
              <p className="text-slate-600">
                Tài sản thế chấp: {contract.collateralNote}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleSign("HOST")}
                  disabled={Boolean(contract.hostConfirmedAt)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {contract.hostConfirmedAt
                    ? "Chủ xe đã ký"
                    : "Ký xác nhận (Chủ xe)"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSign("RENTER")}
                  disabled={Boolean(contract.renterConfirmedAt)}
                  className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {contract.renterConfirmedAt
                    ? "Khách đã ký"
                    : "Ký xác nhận (Khách thuê)"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Biên bản giao nhận */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ClipboardCheck className="h-4 w-4 text-emerald-600" />
            <span>Biên bản giao / nhận xe</span>
          </h2>

          {handovers.length > 0 && (
            <div className="mt-3 space-y-2">
              {handovers.map((h) => (
                <div
                  key={h.id}
                  className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700"
                >
                  <strong>
                    {h.handoverType === "CHECK_IN" ? "Giao xe" : "Trả xe"}
                  </strong>{" "}
                  — ODO: {h.odoReading.toLocaleString("vi-VN")} km • Nhiên liệu:{" "}
                  {h.fuelLevelPct}% • {h.conditionNotes}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleHandover} className="mt-3 space-y-3 text-sm">
            <div className="grid grid-cols-3 gap-2">
              <select
                value={handoverType}
                onChange={(e) =>
                  setHandoverType(e.target.value as HandoverType)
                }
                className="rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                <option value="CHECK_IN">Giao xe</option>
                <option value="CHECK_OUT">Trả xe</option>
              </select>
              <input
                type="number"
                value={odo}
                onChange={(e) => setOdo(Number(e.target.value))}
                placeholder="ODO (km)"
                className="rounded-xl border border-slate-300 px-2 py-1.5 text-xs"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={fuel}
                onChange={(e) => setFuel(Number(e.target.value))}
                placeholder="% Nhiên liệu"
                className="rounded-xl border border-slate-300 px-2 py-1.5 text-xs"
              />
            </div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ghi chú tình trạng xe..."
              className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Lưu biên bản
            </button>
          </form>
        </div>

        {/* Báo cáo sự cố */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <span>Báo cáo sự cố / Tranh chấp</span>
          </h2>
          <form onSubmit={handleDispute} className="mt-3 space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={incidentType}
                onChange={(e) =>
                  setIncidentType(e.target.value as IncidentType)
                }
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="LATE_RETURN">Trả xe trễ</option>
                <option value="DAMAGE">Hư hỏng / Va quẹt</option>
                <option value="TRAFFIC_FINE">Phạt nguội</option>
              </select>
              <input
                type="number"
                value={proposedAmount}
                onChange={(e) => setProposedAmount(Number(e.target.value))}
                placeholder="Số tiền đề xuất"
                className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
            <textarea
              required
              rows={2}
              value={incidentDesc}
              onChange={(e) => setIncidentDesc(e.target.value)}
              placeholder="Mô tả chi tiết sự cố..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl border border-amber-500 px-3.5 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50"
            >
              Gửi báo cáo sự cố
            </button>
          </form>
        </div>

        {/* Đánh giá */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Star className="h-4 w-4 text-amber-400" />
            <span>Đánh giá chuyến đi</span>
          </h2>
          <form onSubmit={handleReview} className="mt-3 space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Số sao:</span>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={s}>
                    {s} sao
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ trải nghiệm của bạn về xe và chủ xe..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500"
            >
              Gửi đánh giá
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function BookingDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">
          Đang tải chi tiết chuyến đi...
        </div>
      }
    >
      <BookingDetailContent />
    </Suspense>
  );
}

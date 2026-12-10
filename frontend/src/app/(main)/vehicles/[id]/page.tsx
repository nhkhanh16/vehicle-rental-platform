"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  ArrowLeft,
  Fuel,
  Gauge,
  KeyRound,
  MapPin,
  Settings2,
  Sparkles,
  Star,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import {
  canDeliver,
  DEMO_DELIVERY_KM,
  getBookingError,
  getBookingEligibilityError,
  getBookingQuote,
  getReviewsByVehicleId,
} from "@/services/bookingService";
import { getVehicleById } from "@/services/vehicleService";
import type { DeliveryType, Review, Vehicle } from "@/types/rental";
import { DEMO_MODE } from "@/services/demoMode";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { defaultRentalTimes } from "@/utils/rentalTime";
import {
  FUEL_TYPE_LABELS,
  TRANSMISSION_LABELS,
  formatDateTime,
  formatVND,
} from "@/utils/format";

function VehicleDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const hydrated = useBrowserStorage();
  if (!hydrated) return <p className="p-8 text-center" role="status">Đang tải thông tin xe...</p>;
  return <VehicleDetail key={params.id + searchParams.toString()} id={Number(params.id)} searchParams={searchParams} />;
}

function VehicleDetail({ id, searchParams }: { id: number; searchParams: URLSearchParams }) {
  const router = useRouter();
  const { user, ready } = useAuth();
  const [vehicleResult, setVehicleResult] = useState<{ id: number; vehicle?: Vehicle; error?: string }>();
  const [reviewResult, setReviewResult] = useState<{ id: number; reviews: Review[]; error?: string }>();
  const [quoteResult, setQuoteResult] = useState<{
    key: string;
    quote?: Awaited<ReturnType<typeof getBookingQuote>>;
    error?: string;
  }>();
  const [defaults] = useState(defaultRentalTimes);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [pickupTime, setPickupTime] = useState(searchParams.get("pickup") || defaults.pickup);
  const [returnTime, setReturnTime] = useState(searchParams.get("return") || defaults.return);
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("SELF_PICKUP");
  const vehicleLoading = vehicleResult?.id !== id;
  const vehicleError = vehicleResult?.id === id ? vehicleResult.error : "";
  const vehicle = vehicleResult?.id === id ? vehicleResult.vehicle : undefined;
  const eligibilityError = vehicle ? getBookingEligibilityError(user, vehicle) : null;
  const reviews = reviewResult?.id === id ? reviewResult.reviews : [];
  const reviewsError = reviewResult?.id === id ? reviewResult.error : "";

  useEffect(() => {
    const controller = new AbortController();
    getVehicleById(id, controller.signal)
      .then((result) => setVehicleResult({ id, vehicle: result }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setVehicleResult({ id, error: error instanceof Error ? error.message : "Không tải được thông tin xe." });
        }
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    getReviewsByVehicleId(id, controller.signal)
      .then((reviews) => setReviewResult({ id, reviews }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setReviewResult({ id, reviews: [], error: error instanceof Error ? error.message : "Không thể tải đánh giá." });
        }
      });
    return () => controller.abort();
  }, [id]);

  const bookingError = vehicle ? getBookingError(vehicle, pickupTime, returnTime) : null;
  const quoteKey = JSON.stringify([id, pickupTime, returnTime, deliveryType]);
  useEffect(() => {
    if (!vehicle || bookingError) return;
    const controller = new AbortController();
    getBookingQuote(vehicle, pickupTime, returnTime, deliveryType, undefined, controller.signal)
      .then((quote) => setQuoteResult({ key: quoteKey, quote }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setQuoteResult({ key: quoteKey, error: error instanceof Error ? error.message : "Không thể tính giá thuê." });
        }
      });
    return () => controller.abort();
  }, [vehicle, pickupTime, returnTime, deliveryType, bookingError, quoteKey]);

  const currentQuote = quoteResult?.key === quoteKey ? quoteResult : undefined;
  const quote = currentQuote?.quote;
  const quoteError = currentQuote?.error ?? "";
  const quoteLoading = Boolean(vehicle && !bookingError && !currentQuote);

  if (vehicleLoading) return <p className="p-8 text-center" role="status">Đang tải thông tin xe...</p>;
  if (vehicleError) return <p className="p-8 text-center text-sm text-rose-700" role="alert">Không tải được xe: {vehicleError}</p>;
  if (!vehicle || vehicle.status !== "ACTIVE") {
    return (
      <div className="mx-auto max-w-6xl px-4 py-14 text-center">
        <p className="text-slate-500">Không tìm thấy thông tin xe.</p>
        <Link
          href="/vehicles"
          className="mt-3 inline-block text-sm font-medium text-emerald-600 hover:underline"
        >
          ← Quay lại danh sách xe
        </Link>
      </div>
    );
  }

  const activeImage =
    vehicle.images[activeImgIdx]?.imageUrl || vehicle.images[0]?.imageUrl;

  function handleProceedBooking() {
    if (!ready || eligibilityError || !vehicle || bookingError || quoteError || !quote) return;
    const query = new URLSearchParams({
      vehicleId: String(vehicle.id),
      pickup: pickupTime,
      return: returnTime,
      deliveryType,
    });
    router.push(`/bookings/checkout?${query.toString()}`);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link
        href="/vehicles"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Quay lại tìm xe</span>
      </Link>

      {/* Gallery ảnh có chuyển đổi */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="h-72 overflow-hidden rounded-2xl bg-slate-200 sm:col-span-3 sm:h-[400px]">
          {activeImage && (
            <img
              src={activeImage}
              alt={vehicle.modelName}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="flex gap-3 sm:flex-col">
          {vehicle.images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveImgIdx(idx)}
              className={`h-20 flex-1 overflow-hidden rounded-xl border-2 transition-all sm:h-auto ${
                activeImgIdx === idx
                  ? "border-emerald-600"
                  : "border-transparent opacity-75 hover:opacity-100"
              }`}
            >
              <img
                src={img.imageUrl}
                alt={img.imageCategory}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                {vehicle.brandName} {vehicle.modelName}{" "}
                {vehicle.manufactureYear}
              </h1>
              <div className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span>{vehicle.ratingAvg?.toFixed(1) ?? "—"}</span>
                <span className="font-normal text-slate-500">
                  ({vehicle.tripCount ?? "—"} chuyến)
                </span>
              </div>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-4 w-4 text-emerald-600" />
              {vehicle.district}, {vehicle.city}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4">
            <div className="flex items-center gap-2.5">
              <Settings2 className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-xs text-slate-500">Hộp số</p>
                <p className="text-sm font-semibold">
                  {TRANSMISSION_LABELS[vehicle.transmission]}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-xs text-slate-500">Số chỗ</p>
                <p className="text-sm font-semibold">{vehicle.seats} chỗ</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Fuel className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-xs text-slate-500">Nhiên liệu</p>
                <p className="text-sm font-semibold">
                  {FUEL_TYPE_LABELS[vehicle.fuelType]}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Gauge className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-xs text-slate-500">Số km đã đi</p>
                <p className="text-sm font-semibold">
                  {vehicle.currentOdo.toLocaleString("vi-VN")} km
                </p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-slate-900">Mô tả xe</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {vehicle.description}
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Tiện nghi trên xe
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {vehicle.featureNames.map((f) => (
                <span
                  key={f}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700"
                >
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  {f}
                </span>
              ))}
            </div>
          </div>

          <section aria-labelledby="rental-options-title" className="rounded-2xl border border-emerald-100 bg-emerald-50/65 p-4 sm:p-5">
            <h2 id="rental-options-title" className="text-lg font-semibold text-slate-900">Nhận xe và thanh toán</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-100 bg-white p-4">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <KeyRound className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Hình thức nhận xe
                </h3>
                <p className="mt-2 text-sm font-semibold text-emerald-800">
                  {canDeliver(vehicle) ? "Tự nhận hoặc giao tận nơi" : "Tự nhận xe"}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {canDeliver(vehicle)
                    ? "Tự nhận không mất phí giao xe. Nếu chọn giao tận nơi, phí được tính khi bạn chọn địa chỉ ở bước đặt xe."
                    : "Nhận xe tại điểm của chủ xe, không mất phí giao xe."}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-white p-4">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Wallet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Cọc giữ chỗ
                </h3>
                <p className="mt-2 text-sm font-semibold text-emerald-800">
                  {vehicle.pricing.reservationDepositPct > 0
                    ? `${vehicle.pricing.reservationDepositPct.toLocaleString("vi-VN")}% tổng tiền theo đơn`
                    : "Không yêu cầu đặt cọc"}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {vehicle.pricing.reservationDepositPct > 0
                    ? "Thanh toán cọc để xác nhận đơn. Phần còn lại, nếu có, trả trực tiếp cho chủ xe khi nhận xe."
                    : "Thanh toán tiền thuê trực tiếp cho chủ xe khi nhận xe."}
                </p>
              </div>
            </div>
          </section>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">
                    {vehicle.hostName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Điểm uy tín: {vehicle.hostReputation}/100
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Đánh giá từ khách thuê ({reviews.length})
              </h3>
              {reviewsError && <p role="alert" className="mt-2 text-sm text-rose-700">Không tải được đánh giá. {reviewsError}</p>}
              {reviews.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">
                  Chưa có đánh giá nào cho xe này.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="rounded-xl bg-slate-50 p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">
                          {rev.reviewerName}
                        </span>
                        <span className="flex items-center gap-1 font-medium text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {rev.rating}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {rev.comment}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {formatDateTime(rev.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="border-b border-slate-100 pb-4">
              <span className="text-2xl font-bold text-emerald-600">
                {formatVND(vehicle.pricing.baseDailyPrice)}
              </span>
              <span className="text-sm text-slate-500"> / ngày</span>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Thời gian nhận xe
                </label>
                <input
                  type="datetime-local"
                  aria-label="Thời gian nhận xe"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Thời gian trả xe
                </label>
                <input
                  type="datetime-local"
                  aria-label="Thời gian trả xe"
                  value={returnTime}
                  onChange={(e) => setReturnTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Hình thức nhận xe
                </label>
                <select
                  aria-label="Hình thức nhận xe"
                  value={deliveryType}
                  onChange={(e) =>
                    setDeliveryType(e.target.value as DeliveryType)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                >
                  <option value="SELF_PICKUP">Tự đến lấy xe (Miễn phí)</option>
                  {DEMO_MODE && canDeliver(vehicle) && <option value="DELIVERY">Giao xe tận nơi</option>}
                </select>
              </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
              {quoteLoading && <p role="status" className="text-sm text-slate-500">Đang kiểm tra lịch và báo giá...</p>}
              {quoteError && <p role="alert" className="text-sm text-rose-700">{quoteError}</p>}
              {quote && <>
                <div className="flex justify-between">
                  <span className="text-slate-600">Đơn giá thuê ({quote.days} ngày)</span>
                  <span>{formatVND(quote.rentalSubtotal)}</span>
                </div>
                {quote.weekendSurcharge > 0 && <div className="flex justify-between">
                  <span className="text-slate-600">Phụ phí cuối tuần</span><span>{formatVND(quote.weekendSurcharge)}</span>
                </div>}
                {DEMO_MODE && quote.deliveryFee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Phí giao xe ({DEMO_DELIVERY_KM} km mẫu)</span>
                    <span>{formatVND(quote.deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold">
                  <span>Tổng tạm tính</span>
                  <span className="text-emerald-600">{formatVND(quote.totalAmount)}</span>
                </div>
              </>}
            </div>

            {bookingError && <p className="mt-4 text-sm text-rose-700" role="status">{bookingError}</p>}
            {eligibilityError && <p className="mt-4 text-sm text-slate-600">{eligibilityError}</p>}
            <button
              type="button"
              onClick={handleProceedBooking}
              disabled={Boolean(!ready || eligibilityError || bookingError || quoteError || quoteLoading || !quote)}
              className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
            >
              Tiếp tục đặt xe
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VehicleDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-500">
          Đang tải thông tin xe...
        </div>
      }
    >
      <VehicleDetailContent />
    </Suspense>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Tag } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import LocationPicker, { type SelectedLocation } from "@/components/maps/LocationPicker";
import {
  canDeliver,
  createBooking,
  getBookingQuote,
  getBookingError,
} from "@/services/bookingService";
import { getVehicleById } from "@/services/vehicleService";
import type { DeliveryType, Vehicle } from "@/types/rental";
import { DEMO_MODE } from "@/services/demoMode";
import { formatVND } from "@/utils/format";
import { defaultRentalTimes } from "@/utils/rentalTime";

function CheckoutContent() {
  const searchParams = useSearchParams();
  const hydrated = useBrowserStorage();
  if (!hydrated) return <p className="p-8 text-center" role="status">Đang tải thông tin đặt xe...</p>;
  return <CheckoutForm key={searchParams.toString()} searchParams={searchParams} />;
}

function CheckoutForm({ searchParams }: { searchParams: URLSearchParams }) {
  const router = useRouter();
  const { user, ready } = useAuth();
  const { showToast } = useToast();

  const vehicleId = Number(searchParams.get("vehicleId"));
  const [vehicleResult, setVehicleResult] = useState<{ id: number; vehicle?: Vehicle; error?: string }>();
  const [defaults] = useState(defaultRentalTimes);
  const [pickupTime, setPickupTime] = useState(
    searchParams.get("pickup") || defaults.pickup
  );
  const [returnTime, setReturnTime] = useState(
    searchParams.get("return") || defaults.return
  );
  const [deliveryType, setDeliveryType] = useState<DeliveryType>(() =>
    searchParams.get("deliveryType") === "DELIVERY" ? "DELIVERY" : "SELF_PICKUP");
  const [deliveryLocation, setDeliveryLocation] = useState<SelectedLocation | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [quoteResult, setQuoteResult] = useState<{
    key: string;
    quote?: Awaited<ReturnType<typeof getBookingQuote>>;
    error?: string;
  }>();

  useEffect(() => {
    if (!Number.isSafeInteger(vehicleId) || vehicleId < 1) return;
    const controller = new AbortController();
    getVehicleById(vehicleId, controller.signal)
      .then((vehicle) => setVehicleResult({ id: vehicleId, vehicle }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setVehicleResult({ id: vehicleId, error: error instanceof Error ? error.message : "Không tải được xe." });
        }
      });
    return () => controller.abort();
  }, [vehicleId]);

  const vehicleLoading = Number.isSafeInteger(vehicleId) && vehicleId > 0 && vehicleResult?.id !== vehicleId;
  const vehicleError = vehicleResult?.id === vehicleId ? vehicleResult.error : "";
  const vehicle = vehicleResult?.id === vehicleId ? vehicleResult.vehicle : undefined;
  const effectiveDeliveryType = deliveryType === "DELIVERY" && vehicle && canDeliver(vehicle) ? "DELIVERY" : "SELF_PICKUP";

  const bookingError = vehicle ? getBookingError(vehicle, pickupTime, returnTime) : null;
  const quoteKey = JSON.stringify([
    vehicleId, pickupTime, returnTime, effectiveDeliveryType, DEMO_MODE ? promoCode : "",
    effectiveDeliveryType === "DELIVERY" ? deliveryLocation : null,
  ]);
  useEffect(() => {
    if (!vehicle || bookingError) return;
    if (effectiveDeliveryType === "DELIVERY" &&
        (!deliveryLocation || !deliveryLocation.address.trim() ||
          !Number.isFinite(deliveryLocation.lat) || !Number.isFinite(deliveryLocation.lng))) {
      setQuoteResult(undefined);
      return;
    }
    const controller = new AbortController();
    getBookingQuote(
      vehicle, pickupTime, returnTime, effectiveDeliveryType,
      DEMO_MODE ? promoCode : undefined, controller.signal, deliveryLocation ?? undefined,
    )
      .then((quote) => setQuoteResult({ key: quoteKey, quote }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setQuoteResult({ key: quoteKey, error: error instanceof Error ? error.message : "Không thể lấy báo giá." });
        }
      });
    return () => controller.abort();
  }, [vehicle, pickupTime, returnTime, effectiveDeliveryType, promoCode, deliveryLocation, bookingError, quoteKey]);

  const currentQuote = quoteResult?.key === quoteKey ? quoteResult : undefined;
  const calc = currentQuote?.quote;
  const quoteError = currentQuote?.error ?? "";
  const needsDeliveryPoint = effectiveDeliveryType === "DELIVERY";
  const deliveryPointReady = deliveryLocation !== null &&
    Boolean(deliveryLocation.address.trim()) &&
    Number.isFinite(deliveryLocation.lat) && Number.isFinite(deliveryLocation.lng);
  const quoteLoading = Boolean(vehicle && !bookingError && (!needsDeliveryPoint || deliveryPointReady) && !currentQuote);

  if (vehicleLoading) return <p className="p-8 text-center" role="status">Đang tải thông tin đặt xe...</p>;
  if (vehicleError) return <p className="p-8 text-center text-sm text-rose-700" role="alert">Không tải được xe: {vehicleError}</p>;
  if (!vehicle || vehicle.status !== "ACTIVE") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 text-center text-sm text-slate-500">
        Xe không còn mở lịch cho thuê.{" "}
        <Link href="/vehicles" className="text-emerald-600 underline">
          Chọn xe khác
        </Link>
      </div>
    );
  }

  const eligibilityError = user && ((!['RENTER', 'HOST'].includes(user.role)) || user.id === vehicle.hostId || user.status !== "ACTIVE")
    ? "Tài khoản này không thể đặt xe này." : null;
  const finalBookingError = eligibilityError || bookingError;

  async function handleConfirm() {
    if (!vehicle || !ready || submitting || finalBookingError || quoteError || !calc || calc.promoError) return;
    if (!user) {
      const booking = new URLSearchParams({
        vehicleId: String(vehicleId),
        pickup: pickupTime,
        return: returnTime,
        deliveryType: effectiveDeliveryType,
      });
      router.push("/login?" + new URLSearchParams({ next: "/bookings/checkout?" + booking }));
      return;
    }
    if (effectiveDeliveryType === "DELIVERY" && !deliveryPointReady) {
      showToast("Hãy chọn vị trí và địa chỉ giao xe trên bản đồ.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const created = await createBooking(user, {
        vehicleId, pickupTime, returnTime, deliveryType: effectiveDeliveryType,
        deliveryLocation: deliveryLocation ?? undefined, promoCode,
      });
      showToast(DEMO_MODE ? `Đã tạo đơn mô phỏng ${created.bookingCode}.` : `Đã tạo đơn ${created.bookingCode}, đang chờ thanh toán.`);
      router.push(`/bookings/${created.id}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể tạo đơn.", "error");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
        Xác nhận đặt xe
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Kiểm tra lịch trình và báo giá trước khi tạo đơn{DEMO_MODE ? " mô phỏng." : "."}
      </p>
      {!DEMO_MODE && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Đơn tạo mới sẽ ở trạng thái chờ thanh toán cọc (giữ chỗ tối đa 15 phút); bạn có thể thanh toán qua VNPay ngay sau khi tạo đơn.</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
            {vehicle.images[0] && <img
              src={vehicle.images[0]?.imageUrl}
              alt={vehicle.modelName}
              className="h-20 w-28 rounded-xl object-cover"
            />}
            <div>
              <h2 className="font-bold text-slate-900">
                {vehicle.brandName} {vehicle.modelName}{" "}
                {vehicle.manufactureYear}
              </h2>
              <p className="text-xs text-slate-500">
                Chủ xe: {vehicle.hostName}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {vehicle.district}, {vehicle.city}
              </p>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold text-slate-900">
              Thông tin chuyến đi
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="checkout-pickup" className="mb-1 block text-xs font-medium text-slate-500">
                  Nhận xe
                </label>
                <input
                  type="datetime-local"
                  id="checkout-pickup"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="checkout-return" className="mb-1 block text-xs font-medium text-slate-500">
                  Trả xe
                </label>
                <input
                  type="datetime-local"
                  id="checkout-return"
                  value={returnTime}
                  onChange={(e) => setReturnTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="checkout-delivery" className="mb-1 block text-xs font-medium text-slate-500">
                Hình thức giao nhận
              </label>
              <select
                id="checkout-delivery"
                value={effectiveDeliveryType}
                onChange={(e) =>
                  setDeliveryType(e.target.value as DeliveryType)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="SELF_PICKUP">
                  Tự nhận xe tại {vehicle.district}
                </option>
                {canDeliver(vehicle) && <option value="DELIVERY">Giao xe tận nơi</option>}
              </select>
            </div>

            {effectiveDeliveryType === "DELIVERY" && (
              <LocationPicker
                label="Chọn vị trí giao xe"
                city={vehicle.city}
                value={deliveryLocation}
                onChange={setDeliveryLocation}
              />
            )}
          </div>

          {DEMO_MODE && <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="flex items-center gap-2 font-semibold text-slate-900">
              <Tag className="h-4 w-4 text-emerald-600" />
              <span>Mã khuyến mãi</span>
            </h3>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                aria-label="Mã khuyến mãi"
                placeholder="Nhập mã ưu đãi (VD: WELCOME10)"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-emerald-600 focus:outline-none"
              />
            </div>
            {calc?.promoError ? (
              <p className="mt-2 text-xs text-rose-600">{calc.promoError}</p>
            ) : calc && calc.discountAmount > 0 ? (
              <p className="mt-2 flex items-center gap-1 text-xs text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đã áp dụng giảm {formatVND(calc.discountAmount)}
              </p>
            ) : null}
          </div>}
        </div>

        <div className="lg:col-span-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-slate-900">Chi tiết giá</h3>
            <div className="mt-4 space-y-2.5 text-sm">
              {quoteLoading && <p role="status" className="text-sm text-slate-500">Đang kiểm tra lịch và báo giá...</p>}
              {quoteError && <p role="alert" className="text-sm text-rose-700">{quoteError}</p>}
              {calc && <>
                <div className="flex justify-between">
                  <span className="text-slate-500">Tiền thuê ({calc.days} ngày)</span>
                  <span>{formatVND(calc.rentalSubtotal)}</span>
                </div>
                {calc.deliveryFee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phí giao xe</span>
                    <span>{formatVND(calc.deliveryFee)}</span>
                  </div>
                )}
                {calc.weekendSurcharge > 0 && <div className="flex justify-between">
                  <span className="text-slate-500">Phụ phí cuối tuần</span><span>{formatVND(calc.weekendSurcharge)}</span>
                </div>}
                {DEMO_MODE && calc.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Giảm giá</span><span>-{formatVND(calc.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-100 pt-2.5 text-base font-bold">
                  <span>Tổng cộng</span><span>{formatVND(calc.totalAmount)}</span>
                </div>
              </>}
            </div>

            {calc && <div className="mt-4 space-y-1.5 rounded-xl bg-emerald-50 p-3.5 text-xs">
              <div className="flex justify-between font-semibold text-emerald-800">
                <span>{DEMO_MODE ? "Tiền cọc mô phỏng" : "Tiền cọc theo đơn"}</span>
                <span>{formatVND(calc.onlineHoldAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Phần còn lại theo đơn</span>
                <span>{formatVND(calc.directPayAmount)}</span>
              </div>
            </div>}

            {finalBookingError && <p className="mt-4 text-sm text-rose-700" role="status">{finalBookingError}</p>}
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!ready || submitting || quoteLoading || !calc || Boolean(finalBookingError || quoteError || calc?.promoError)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
            >
              <CreditCard className="h-4 w-4" />
              <span>{submitting ? "Đang tạo đơn..." : !user ? "Đăng nhập để đặt xe" : DEMO_MODE ? "Đặt xe mô phỏng" : "Tạo đơn chờ thanh toán"}</span>
            </button>
            <p className="mt-3 text-center text-xs text-slate-600">
              Xem chính sách đặt cọc và hủy đơn trong{" "}
              <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-800 underline underline-offset-2">
                Điều khoản dịch vụ
              </Link>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 text-sm text-slate-500">
          Đang tải thông tin thanh toán...
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}

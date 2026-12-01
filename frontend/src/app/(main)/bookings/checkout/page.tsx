"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CheckCircle2, CreditCard, Tag } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import {
  calculateBookingPrice,
  createBooking,
} from "@/services/bookingService";
import { getVehicleById } from "@/services/vehicleService";
import { DeliveryType, Vehicle } from "@/types/rental";
import { formatVND } from "@/utils/format";

function CheckoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, ready } = useAuth();
  const { showToast } = useToast();

  const vehicleId = Number(searchParams.get("vehicleId") || 1);
  const [vehicle] = useState<Vehicle | null>(
    () => getVehicleById(vehicleId) ?? null
  );
  const [pickupTime, setPickupTime] = useState(
    searchParams.get("pickup") || "2026-12-05T08:00"
  );
  const [returnTime, setReturnTime] = useState(
    searchParams.get("return") || "2026-12-07T18:00"
  );
  const [deliveryType, setDeliveryType] = useState<DeliveryType>(
    (searchParams.get("deliveryType") as DeliveryType) || "SELF_PICKUP"
  );
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [promoCode, setPromoCode] = useState("WELCOME10");

  if (!vehicle) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 text-center text-sm text-slate-500">
        Không tìm thấy thông tin xe.{" "}
        <Link href="/vehicles" className="text-emerald-600 underline">
          Chọn xe khác
        </Link>
      </div>
    );
  }

  const calc = calculateBookingPrice({
    vehicle,
    pickupTime,
    returnTime,
    deliveryType,
    promoCode,
  });

  function handleConfirm() {
    if (!vehicle || !ready) return;
    if (!user) {
      const booking = new URLSearchParams({
        vehicleId: String(vehicleId),
        pickup: pickupTime,
        return: returnTime,
        deliveryType,
      });
      router.push("/login?" + new URLSearchParams({ next: "/bookings/checkout?" + booking }));
      return;
    }
    if (deliveryType === "DELIVERY" && !deliveryAddress.trim()) {
      showToast("Vui lòng nhập địa chỉ giao xe.", "error");
      return;
    }
    const created = createBooking({
      renterId: user.id,
      renterName: user.fullName,
      vehicle,
      pickupTime,
      returnTime,
      deliveryType,
      deliveryAddress:
        deliveryType === "DELIVERY" ? deliveryAddress : undefined,
      promoCode,
    });
    showToast(`Đặt xe thành công! Mã đơn: ${created.bookingCode}`);
    router.push(`/bookings/${created.id}`);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
        Xác nhận &amp; Thanh toán giữ chỗ
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Kiểm tra lại lịch trình, áp dụng mã ưu đãi và thanh toán tiền cọc giữ
        xe.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
            <img
              src={vehicle.images[0]?.imageUrl}
              alt={vehicle.modelName}
              className="h-20 w-28 rounded-xl object-cover"
            />
            <div>
              <h2 className="font-bold text-slate-900">
                {vehicle.brandName} {vehicle.modelName}{" "}
                {vehicle.manufactureYear}
              </h2>
              <p className="text-xs text-slate-500">
                Chủ xe: {vehicle.hostName} • Biển số: {vehicle.licensePlate}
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
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Nhận xe
                </label>
                <input
                  type="datetime-local"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Trả xe
                </label>
                <input
                  type="datetime-local"
                  value={returnTime}
                  onChange={(e) => setReturnTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Hình thức giao nhận
              </label>
              <select
                value={deliveryType}
                onChange={(e) =>
                  setDeliveryType(e.target.value as DeliveryType)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="SELF_PICKUP">
                  Khách tự đến nhận tại {vehicle.addressText}
                </option>
                <option value="DELIVERY">Giao xe tận nơi</option>
              </select>
            </div>

            {deliveryType === "DELIVERY" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Địa chỉ giao xe *
                </label>
                <input
                  type="text"
                  placeholder="Nhập địa chỉ nhận xe..."
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="flex items-center gap-2 font-semibold text-slate-900">
              <Tag className="h-4 w-4 text-emerald-600" />
              <span>Mã khuyến mãi</span>
            </h3>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                placeholder="Nhập mã ưu đãi (VD: WELCOME10)"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-emerald-600 focus:outline-none"
              />
            </div>
            {calc.promoError ? (
              <p className="mt-2 text-xs text-rose-600">{calc.promoError}</p>
            ) : calc.discountAmount > 0 ? (
              <p className="mt-2 flex items-center gap-1 text-xs text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đã áp dụng giảm {formatVND(calc.discountAmount)}
              </p>
            ) : null}
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-slate-900">Chi tiết giá</h3>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">
                  Tiền thuê ({calc.days} ngày)
                </span>
                <span>{formatVND(calc.rentalSubtotal)}</span>
              </div>
              {calc.deliveryFee > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Phí giao xe</span>
                  <span>{formatVND(calc.deliveryFee)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Phí dịch vụ (5%)</span>
                <span>{formatVND(calc.platformFee)}</span>
              </div>
              {calc.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Giảm giá</span>
                  <span>-{formatVND(calc.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2.5 text-base font-bold">
                <span>Tổng cộng</span>
                <span>{formatVND(calc.totalAmount)}</span>
              </div>
            </div>

            <div className="mt-4 space-y-1.5 rounded-xl bg-emerald-50 p-3.5 text-xs">
              <div className="flex justify-between font-semibold text-emerald-800">
                <span>
                  Cọc giữ chỗ online ({vehicle.pricing.reservationDepositPct}%)
                </span>
                <span>{formatVND(calc.onlineHoldAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Thanh toán khi nhận xe</span>
                <span>{formatVND(calc.directPayAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirm}
              disabled={!ready}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
            >
              <CreditCard className="h-4 w-4" />
              <span>{ready && !user ? "Đăng nhập để đặt xe" : "Thanh toán giữ chỗ & Đặt xe"}</span>
            </button>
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

import {
  SEED_BOOKINGS, SEED_CONTRACTS, SEED_HANDOVERS,
  SEED_NOTIFICATIONS, SEED_PROMOTIONS, SEED_REVIEWS,
} from "@/data/seed";
import type {
  Booking, BookingStatus, CollateralType, DeliveryType, HandoverRecord, HandoverType,
  NotificationItem, Promotion, RentalContract, Review, User, Vehicle,
} from "@/types/rental";
import { DAY_MS, rentalPeriodError, rentalTime, vietnamInputTime } from "@/utils/rentalTime";
import { DEMO_MODE } from "./demoMode";
import { listDemoUsers } from "./demoAccounts";
import { ApiError, apiRequest } from "./apiClient";
import { loadFromStorage, saveToStorage, withMockStorageLock } from "./storage";
import { getAllVehicles } from "./vehicleService";

const RENTAL = "rental";
const HELD_STATUSES: BookingStatus[] = ["PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS"];

interface RentalState {
  bookings: Booking[];
  contracts: RentalContract[];
  handovers: HandoverRecord[];
  reviews: Review[];
  notifications: NotificationItem[];
  promotions: Promotion[];
}

type StoredRentalState = Omit<RentalState, "bookings"> & {
  bookings: (Booking | (Omit<Booking, "status"> & { status: "DISPUTED" }))[];
  disputes?: { bookingId: number; previousBookingStatus?: "IN_PROGRESS" | "COMPLETED"; resolvedAt?: string }[];
};

function rentalState(): RentalState {
  const { bookings, disputes, notifications, ...state } = loadFromStorage<StoredRentalState>(RENTAL, {
    bookings: DEMO_MODE ? SEED_BOOKINGS : [],
    contracts: DEMO_MODE ? SEED_CONTRACTS : [],
    handovers: DEMO_MODE ? SEED_HANDOVERS : [],
    reviews: SEED_REVIEWS,
    notifications: DEMO_MODE ? SEED_NOTIFICATIONS : [],
    promotions: SEED_PROMOTIONS,
  });

  // Recover rentals saved by earlier versions without discarding their handover history.
  return {
    ...state,
    bookings: bookings.map((booking) => {
      if (booking.status !== "DISPUTED") return booking;
      const confirmed = state.handovers.filter((record) => record.bookingId === booking.id &&
        record.hostConfirmedAt && record.renterConfirmedAt);
      const previous = disputes?.find((report) => report.bookingId === booking.id && !report.resolvedAt)?.previousBookingStatus;
      const status = confirmed.some((record) => record.handoverType === "CHECK_OUT") || previous === "COMPLETED"
        ? "COMPLETED"
        : previous === "IN_PROGRESS" || confirmed.some((record) => record.handoverType === "CHECK_IN")
          ? "IN_PROGRESS" : "CONFIRMED";
      return { ...booking, status };
    }),
    notifications: notifications.filter((item) => item.type !== "DISPUTE"),
  };
}

async function transact<T>(change: (state: RentalState) => T): Promise<T> {
  function commit() {
    const existing = rentalState();
    const state = {
      bookings: [...existing.bookings],
      contracts: [...existing.contracts],
      handovers: [...existing.handovers],
      reviews: [...existing.reviews],
      notifications: [...existing.notifications],
      promotions: [...existing.promotions],
    };
    const result = change(state);
    saveToStorage(RENTAL, state);
    return result;
  }

  return withMockStorageLock(commit);
}

function nextId(items: { id: number }[]) {
  return items.reduce((next, item) => Math.max(next, item.id + 1), Date.now());
}

function notify(state: RentalState, userId: number, booking: Booking, type: string, title: string) {
  if (userId < 1) return;
  state.notifications.unshift({
    id: nextId(state.notifications), userId, type, title, bookingId: booking.id,
    content: booking.bookingCode + " · " + booking.vehicleTitle,
    isRead: false, createdAt: new Date().toISOString(),
  });
}

function assertAdmin(user: User) {
  if (user.role !== "ADMIN" || user.status !== "ACTIVE") {
    throw new Error("Chỉ quản trị viên được quản lý khuyến mãi.");
  }
}

export function getPromotions(): Promotion[] {
  return rentalState().promotions;
}

function mapPromotion(promotion: Promotion): Promotion {
  return { ...promotion, validFrom: promotion.validFrom + "+07:00", validTo: promotion.validTo + "+07:00" };
}

export async function listAdminPromotions(signal?: AbortSignal): Promise<Promotion[]> {
  if (DEMO_MODE) return getPromotions();
  const list = await apiRequest<Promotion[]>("/admin/promotions", { signal });
  return list.map(mapPromotion);
}

export async function createPromotion(user: User, payload: Omit<Promotion, "id" | "usedCount">): Promise<Promotion> {
  assertAdmin(user);
  const code = payload.code.trim().toUpperCase();
  if (!DEMO_MODE) {
    return mapPromotion(await apiRequest<Promotion>("/admin/promotions", {
      method: "POST",
      body: JSON.stringify({ ...payload, code }),
    }));
  }
  const start = rentalTime(payload.validFrom);
  const end = rentalTime(payload.validTo);
  if (!/^[A-Z0-9_-]{2,30}$/.test(code) || !Number.isInteger(payload.discountValue) ||
    payload.discountValue < 1 || (payload.discountType === "PERCENT" && payload.discountValue > 100) ||
    !Number.isInteger(payload.minOrderValue) || payload.minOrderValue < 0 ||
    !Number.isInteger(payload.usageLimit) || payload.usageLimit < 1 ||
    !(end > start) || end <= Date.now() ||
    (payload.maxDiscountAmount !== undefined && (!Number.isInteger(payload.maxDiscountAmount) || payload.maxDiscountAmount < 1))) {
    throw new Error("Mã, mức giảm, thời hạn hoặc lượt sử dụng chưa hợp lệ.");
  }

  return transact((state) => {
    if (state.promotions.some((promo) => promo.code === code)) throw new Error("Mã khuyến mãi đã tồn tại.");
    const promo = { ...payload, code, id: nextId(state.promotions), usedCount: 0 };
    state.promotions.unshift(promo);
    return promo;
  });
}

export async function setPromotionStatus(user: User, id: number, isActive: boolean): Promise<Promotion> {
  assertAdmin(user);
  if (!DEMO_MODE) {
    return mapPromotion(await apiRequest<Promotion>(`/admin/promotions/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    }));
  }
  return transact((state) => {
    const index = state.promotions.findIndex((promo) => promo.id === id);
    if (index < 0) throw new Error("Không tìm thấy mã khuyến mãi.");
    const updated = { ...state.promotions[index], isActive };
    state.promotions[index] = updated;
    return updated;
  });
}

export const DEMO_DELIVERY_KM = 5;

export function canDeliver(vehicle: Vehicle) {
  return vehicle.pricing.maxDeliveryKm > 0;
}

export function getDeliveryDistanceKm(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDelta = radians(toLat - fromLat);
  const lngDelta = radians(toLng - fromLng);
  const startLat = radians(fromLat);
  const endLat = radians(toLat);
  const a = Math.sin(latDelta / 2) ** 2
    + Math.cos(startLat) * Math.cos(endLat) * Math.sin(lngDelta / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface PricingInput {
  vehicle: Vehicle;
  pickupTime: string;
  returnTime: string;
  deliveryType: DeliveryType;
  deliveryLocation?: { lat: number; lng: number; address: string };
  promoCode?: string;
}

export function calculateBookingPrice(params: PricingInput, promotions = getPromotions()) {
  const start = rentalTime(params.pickupTime);
  const end = rentalTime(params.returnTime);
  const days = end > start ? Math.ceil((end - start) / DAY_MS) : 0;
  const price = params.vehicle.pricing;
  const rentalSubtotal = days * price.baseDailyPrice;
  let weekendDays = Math.floor(days / 7) * 2;
  for (let day = 0; day < days % 7; day++) {
    const date = new Date(vietnamInputTime(start + day * DAY_MS).slice(0, 10) + "T00:00:00Z");
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) weekendDays++;
  }
  const weekendSurcharge = Math.round(weekendDays * price.baseDailyPrice * price.weekendSurchargePct / 100);
  const deliveryDistance = params.deliveryLocation && params.vehicle.lat != null && params.vehicle.lng != null
    ? getDeliveryDistanceKm(params.vehicle.lat, params.vehicle.lng, params.deliveryLocation.lat, params.deliveryLocation.lng)
    : DEMO_DELIVERY_KM;
  const deliveryFee = days && params.deliveryType === "DELIVERY" && canDeliver(params.vehicle)
    ? Math.round(deliveryDistance * price.deliveryFeePerKm) : 0;

  let discountAmount = 0;
  let promoError: string | undefined;
  const code = params.promoCode?.trim().toUpperCase();

  if (code && days) {
    const now = Date.now();
    const promo = promotions.find((item) => item.code === code && item.isActive);
    if (!promo || !(rentalTime(promo.validFrom) <= now && now <= rentalTime(promo.validTo))) {
      promoError = "Mã khuyến mãi không hợp lệ hoặc ngoài thời gian áp dụng.";
    } else if (promo.usedCount >= promo.usageLimit) {
      promoError = "Mã khuyến mãi đã hết lượt sử dụng.";
    } else if (rentalSubtotal < promo.minOrderValue) {
      promoError = "Đơn chưa đạt giá trị tối thiểu của mã khuyến mãi.";
    } else {
      const discount = promo.discountType === "PERCENT"
        ? Math.round(rentalSubtotal * promo.discountValue / 100) : promo.discountValue;
      discountAmount = Math.min(discount, promo.maxDiscountAmount ?? Infinity, rentalSubtotal);
    }
  }

  const totalAmount = rentalSubtotal + weekendSurcharge + deliveryFee - discountAmount;
  const onlineHoldAmount = Math.round(totalAmount * price.reservationDepositPct / 100);
  return { days, rentalSubtotal, weekendSurcharge, deliveryFee, discountAmount, platformFee: 0,
    totalAmount, onlineHoldAmount, directPayAmount: totalAmount - onlineHoldAmount, promoError };
}

interface BookingPriceApiDto {
  days: number;
  rentalSubtotal: number;
  weekendSurcharge: number;
  deliveryFee: number;
  discountAmount: number;
  platformFee: number;
  totalAmount: number;
  onlineHoldAmount: number;
  directPayAmount: number;
}

interface BookingApiDto {
  holdExpiresAt: string | null;
  holdActive: boolean;
  id: number;
  bookingCode: string;
  promotionCode?: string | null;
  renterId: number;
  vehicleId: number;
  vehicleTitle: string;
  pickupTime: string;
  returnTime: string;
  deliveryType: DeliveryType;
  status: BookingStatus;
  price: BookingPriceApiDto;
  createdAt: string;
  renterName: string;
  hostId: number;
  hostName: string;
  licensePlate?: string | null;
  pickupAddress?: string | null;
  deliveryAddress?: string | null;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
}

interface ContractApiDto extends Omit<RentalContract, "hostConfirmedAt" | "renterConfirmedAt" | "counterpartPhone"> {
  hostConfirmedAt?: string | null;
  renterConfirmedAt?: string | null;
  counterpartPhone?: string | null;
}

interface HandoverApiDto extends Omit<HandoverRecord, "handoverType" | "hostConfirmedAt" | "renterConfirmedAt"> {
  type: HandoverType;
  hostConfirmedAt?: string | null;
  renterConfirmedAt?: string | null;
}

function mapBooking(dto: BookingApiDto): Booking {
  if (!dto.price) throw new Error("Phản hồi đơn thuê không có thông tin giá.");
  return {
    id: dto.id,
    bookingCode: dto.bookingCode,
    promotionCode: dto.promotionCode ?? undefined,
    renterId: dto.renterId,
    renterName: dto.renterName,
    hostId: dto.hostId,
    hostName: dto.hostName,
    vehicleId: dto.vehicleId,
    vehicleTitle: dto.vehicleTitle,
    vehicleImage: "",
    holdExpiresAt: dto.holdExpiresAt,
    holdActive: dto.holdActive,
    licensePlate: dto.licensePlate ?? "",
    pickupAddress: dto.pickupAddress ?? undefined,
    deliveryAddress: dto.deliveryAddress ?? undefined,
    deliveryLat: dto.deliveryLat ?? undefined,
    deliveryLng: dto.deliveryLng ?? undefined,
    pickupTime: dto.pickupTime,
    returnTime: dto.returnTime,
    deliveryType: dto.deliveryType,
    rentalSubtotal: Number(dto.price.rentalSubtotal),
    weekendSurcharge: Number(dto.price.weekendSurcharge),
    deliveryFee: Number(dto.price.deliveryFee),
    discountAmount: Number(dto.price.discountAmount),
    platformFee: Number(dto.price.platformFee),
    totalAmount: Number(dto.price.totalAmount),
    onlineHoldAmount: Number(dto.price.onlineHoldAmount),
    directPayAmount: Number(dto.price.directPayAmount),
    status: dto.status,
    createdAt: dto.createdAt,
  };
}

function mapContract(dto: ContractApiDto): RentalContract {
  return {
    ...dto,
    hostConfirmedAt: dto.hostConfirmedAt ?? undefined,
    renterConfirmedAt: dto.renterConfirmedAt ?? undefined,
    counterpartPhone: dto.counterpartPhone ?? undefined,
  };
}

function mapHandover(dto: HandoverApiDto): HandoverRecord {
  return {
    id: dto.id,
    bookingId: dto.bookingId,
    handoverType: dto.type,
    odoReading: dto.odoReading,
    fuelLevelPct: dto.fuelLevelPct,
    conditionNotes: dto.conditionNotes,
    hostConfirmedAt: dto.hostConfirmedAt ?? undefined,
    renterConfirmedAt: dto.renterConfirmedAt ?? undefined,
    createdAt: dto.createdAt,
  };
}

async function optionalApiRequest<T>(path: string, options?: RequestInit): Promise<T | undefined> {
  try {
    return await apiRequest<T>(path, options);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined;
    throw error;
  }
}

export async function getBookingQuote(
  vehicle: Vehicle,
  pickupTime: string,
  returnTime: string,
  deliveryType: DeliveryType,
  promoCode?: string,
  signal?: AbortSignal,
  deliveryLocation?: { lat: number; lng: number; address: string },
) {
  if (DEMO_MODE) {
    if (deliveryType === "DELIVERY" && deliveryLocation) {
      if (vehicle.lat == null || vehicle.lng == null) throw new Error("Xe chưa có tọa độ để tính phạm vi giao.");
      const distance = getDeliveryDistanceKm(vehicle.lat, vehicle.lng, deliveryLocation.lat, deliveryLocation.lng);
      if (distance > vehicle.pricing.maxDeliveryKm) {
        throw new Error(`Vị trí giao xe vượt quá bán kính ${vehicle.pricing.maxDeliveryKm} km của chủ xe.`);
      }
    }
    return calculateBookingPrice({ vehicle, pickupTime, returnTime, deliveryType, deliveryLocation, promoCode });
  }
  const quote = await apiRequest<BookingPriceApiDto>("/bookings/quote", {
    method: "POST",
    body: JSON.stringify({
      vehicleId: vehicle.id,
      pickupTime,
      returnTime,
      deliveryType,
      promoCode: promoCode?.trim() || undefined,
      ...(deliveryType === "DELIVERY" && deliveryLocation ? {
        deliveryAddress: deliveryLocation.address,
        deliveryLat: deliveryLocation.lat,
        deliveryLng: deliveryLocation.lng,
      } : {}),
    }),
    signal,
  });
  return {
    ...quote,
    rentalSubtotal: Number(quote.rentalSubtotal),
    weekendSurcharge: Number(quote.weekendSurcharge),
    deliveryFee: Number(quote.deliveryFee),
    discountAmount: Number(quote.discountAmount),
    platformFee: Number(quote.platformFee),
    totalAmount: Number(quote.totalAmount),
    onlineHoldAmount: Number(quote.onlineHoldAmount),
    directPayAmount: Number(quote.directPayAmount),
    promoError: undefined,
  };
}

export function getBookingRole(booking: Booking, user: User | null): "HOST" | "RENTER" | null {
  if (!user || user.status !== "ACTIVE") return null;
  if (user.id === booking.renterId && (user.role === "RENTER" || user.role === "HOST")) return "RENTER";
  if (user.id === booking.hostId && user.role === "HOST") return "HOST";
  return null;
}

export async function getUserBookings(user: User, signal?: AbortSignal): Promise<Booking[]> {
  if (DEMO_MODE) return rentalState().bookings.filter((booking) => getBookingRole(booking, user));
  const mineRequest = apiRequest<BookingApiDto[]>("/bookings", { signal });
  const hostRequest = user.role === "HOST"
    ? apiRequest<BookingApiDto[]>("/host/bookings", { signal })
    : Promise.resolve([]);
  const [mine, hosted] = await Promise.all([mineRequest, hostRequest]);
  const byId = new Map<number, Booking>();
  for (const dto of [...mine, ...hosted]) {
    const booking = mapBooking(dto);
    if (getBookingRole(booking, user)) byId.set(booking.id, booking);
  }
  return [...byId.values()].sort((first, second) => rentalTime(second.createdAt) - rentalTime(first.createdAt));
}

function bookingError(vehicle: Vehicle, pickup: string, dropoff: string, bookings: Booking[]) {
  if (vehicle.status !== "ACTIVE") return "Xe hiện không mở lịch cho thuê.";
  if (vehicle.hostId < 1) return "Xe mẫu chỉ nhận đặt trong chế độ demo.";
  const error = rentalPeriodError(pickup, dropoff);
  if (error) return error;
  const start = rentalTime(pickup);
  const end = rentalTime(dropoff);
  if (bookings.some((booking) => booking.vehicleId === vehicle.id && HELD_STATUSES.includes(booking.status) &&
    rentalTime(booking.pickupTime) < end && start < rentalTime(booking.returnTime)) ||
    vehicle.availabilityBlocks?.some((block) => rentalTime(block.start) < end && start < rentalTime(block.end))) {
    return "Xe đã có đơn trong khoảng thời gian này. Hãy chọn khung giờ khác.";
  }
  return null;
}

export function getBookingError(vehicle: Vehicle, pickup: string, dropoff: string) {
  if (!DEMO_MODE) {
    if (vehicle.status !== "ACTIVE") return "Xe hiện không mở lịch cho thuê.";
    return rentalPeriodError(pickup, dropoff);
  }
  return bookingError(vehicle, pickup, dropoff, rentalState().bookings);
}

export function isVehicleReserved(id: number) {
  return rentalState().bookings.some((booking) =>
    booking.vehicleId === id && (booking.status === "IN_PROGRESS" ||
      (HELD_STATUSES.includes(booking.status) && rentalTime(booking.returnTime) > Date.now())));
}

interface CreateBookingInput extends Omit<PricingInput, "vehicle"> {
  vehicleId: number;
  deliveryAddress?: string;
}

export async function createBooking(user: User, payload: CreateBookingInput): Promise<Booking> {
  if (!/^0[0-9]{9}$/.test(user.phone ?? "")) {
    throw new Error("Vui lòng cập nhật số điện thoại trong Hồ sơ trước khi đặt xe.");
  }
  if (!DEMO_MODE) {
    if (user.status !== "ACTIVE" || (user.role !== "RENTER" && user.role !== "HOST")) {
      throw new Error("Tài khoản này không thể đặt xe.");
    }
    if (payload.deliveryType === "DELIVERY" &&
        (!payload.deliveryLocation || !payload.deliveryLocation.address.trim())) {
      throw new Error("Chọn vị trí giao xe hợp lệ trên bản đồ.");
    }
    const booking = await apiRequest<BookingApiDto>("/bookings", {
      method: "POST",
      body: JSON.stringify({
        vehicleId: payload.vehicleId,
        pickupTime: payload.pickupTime,
        returnTime: payload.returnTime,
        deliveryType: payload.deliveryType,
        promoCode: payload.promoCode?.trim() || undefined,
        ...(payload.deliveryType === "DELIVERY" && payload.deliveryLocation ? {
          deliveryAddress: payload.deliveryLocation.address,
          deliveryLat: payload.deliveryLocation.lat,
          deliveryLng: payload.deliveryLocation.lng,
        } : {}),
      }),
    });
    return mapBooking(booking);
  }

  return transact((state) => {
      const vehicle = getAllVehicles().find((entry) => entry.id === payload.vehicleId);
      if (!vehicle) throw new Error("Không tìm thấy xe.");
      if (user.status !== "ACTIVE" || (user.role !== "RENTER" && user.role !== "HOST") || vehicle.hostId === user.id) {
        throw new Error("Tài khoản này không thể đặt xe này.");
      }
      const error = bookingError(vehicle, payload.pickupTime, payload.returnTime, state.bookings);
      if (error) throw new Error(error);
      if (payload.deliveryType === "DELIVERY" && (!canDeliver(vehicle) || !payload.deliveryLocation?.address.trim())) {
        throw new Error("Hãy chọn hình thức giao xe phù hợp và vị trí trên bản đồ.");
      }
      if (payload.deliveryType === "DELIVERY") {
        if (vehicle.lat == null || vehicle.lng == null || !payload.deliveryLocation) {
          throw new Error("Xe hoặc điểm giao chưa có tọa độ hợp lệ.");
        }
        const distance = getDeliveryDistanceKm(vehicle.lat, vehicle.lng, payload.deliveryLocation.lat, payload.deliveryLocation.lng);
        if (distance > vehicle.pricing.maxDeliveryKm) {
          throw new Error(`Vị trí giao xe vượt quá bán kính ${vehicle.pricing.maxDeliveryKm} km của chủ xe.`);
        }
      }
      const price = calculateBookingPrice({ ...payload, vehicle }, state.promotions);
      if (price.promoError) throw new Error(price.promoError);
      const id = nextId(state.bookings);
      const promotionCode = payload.promoCode?.trim().toUpperCase() || undefined;
      const booking: Booking = {
        id, bookingCode: "BK-" + id.toString(36).toUpperCase(),
        rentalSubtotal: price.rentalSubtotal, weekendSurcharge: price.weekendSurcharge, deliveryFee: price.deliveryFee,
        discountAmount: price.discountAmount, platformFee: price.platformFee, totalAmount: price.totalAmount,
        onlineHoldAmount: price.onlineHoldAmount, directPayAmount: price.directPayAmount,
        renterId: user.id, renterName: user.fullName, hostId: vehicle.hostId, hostName: vehicle.hostName,
        vehicleId: vehicle.id, vehicleTitle: vehicle.brandName + " " + vehicle.modelName + " (" + vehicle.manufactureYear + ")",
        vehicleImage: vehicle.images.find((image) => image.isPrimary)?.imageUrl ?? vehicle.images[0]?.imageUrl ?? "",
        licensePlate: vehicle.licensePlate ?? "", pickupTime: payload.pickupTime, returnTime: payload.returnTime,
        deliveryType: payload.deliveryType,
        deliveryAddress: payload.deliveryType === "DELIVERY" ? payload.deliveryLocation?.address.trim() : undefined,
        deliveryLat: payload.deliveryType === "DELIVERY" ? payload.deliveryLocation?.lat : undefined,
        deliveryLng: payload.deliveryType === "DELIVERY" ? payload.deliveryLocation?.lng : undefined,
        promotionCode, status: "CONFIRMED", createdAt: new Date().toISOString(),
      };
      state.bookings.unshift(booking);
      state.contracts.push({
        id: nextId(state.contracts), bookingId: id, contractCode: "HD-" + id.toString(36).toUpperCase(),
        collateralType: "MOTORBIKE_AND_REG", collateralNote: "Xe máy và đăng ký xe hoặc 15.000.000đ tiền mặt.",
        status: "DRAFT",
      });
      state.promotions = state.promotions.map((promo) => promo.code === promotionCode
        ? { ...promo, usedCount: promo.usedCount + 1 } : promo);
      notify(state, booking.renterId, booking, "BOOKING_CONFIRMED", "Đã xác nhận đặt xe");
      notify(state, booking.hostId, booking, "BOOKING_CONFIRMED", "Có đơn thuê xe mới");
      return booking;
  });
}

function ownedBooking(state: RentalState, id: number, user: User) {
  const index = state.bookings.findIndex((booking) => booking.id === id);
  const booking = state.bookings[index];
  const role = booking ? getBookingRole(booking, user) : null;
  if (!role) throw new Error("Không tìm thấy đơn đặt xe của bạn.");
  return { index, booking, role };
}

export function canCancelBooking(booking: Booking, user: User) {
  const role = getBookingRole(booking, user);
  if (role === "RENTER") {
    const allowedStatus = booking.status === "CONFIRMED" || booking.status === "PENDING_PAYMENT";
    return allowedStatus && (!DEMO_MODE || rentalTime(booking.pickupTime) > Date.now());
  }
  if (role === "HOST") {
    return booking.status === "CONFIRMED";
  }
  return false;
}

export async function cancelBooking(id: number, user: User): Promise<void> {
  if (!DEMO_MODE) {
    const role = user.role;
    const endpoint = role === "HOST" ? `/host/bookings/${id}/cancel` : `/bookings/${id}/cancel`;
    await apiRequest<BookingApiDto>(endpoint, { method: "POST" });
    return;
  }
  return transact((state) => {
    const { index, booking } = ownedBooking(state, id, user);
    if (!canCancelBooking(booking, user)) throw new Error("Đơn này không còn có thể hủy.");
    state.bookings[index] = { ...booking, status: "CANCELLED" };
    state.contracts = state.contracts.map((contract) => contract.bookingId === id
      ? { ...contract, status: "VOIDED" } : contract);
    state.promotions = state.promotions.map((promo) => promo.code === booking.promotionCode
      ? { ...promo, usedCount: Math.max(0, promo.usedCount - 1) } : promo);
    notify(state, booking.renterId, booking, "BOOKING_CANCELLED", "Đã hủy chuyến đi");
    notify(state, booking.hostId, booking, "BOOKING_CANCELLED", "Khách thuê đã hủy đơn");
  });
}

export interface BookingDetail {
  booking: Booking;
  contract?: RentalContract;
  handovers: HandoverRecord[];
  review?: Review;
}

export async function getBookingDetails(id: number, user: User, signal?: AbortSignal): Promise<BookingDetail | null> {
  if (!DEMO_MODE) {
    let bookingDto: BookingApiDto;
    try {
      bookingDto = await apiRequest<BookingApiDto>(`/bookings/${id}`, { signal });
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404) throw error;
      if (user.role !== "HOST") return null;
      try {
        bookingDto = await apiRequest<BookingApiDto>(`/host/bookings/${id}`, { signal });
      } catch (hostError) {
        if (hostError instanceof ApiError && hostError.status === 404) return null;
        throw hostError;
      }
    }

    const booking = mapBooking(bookingDto);
    if (!getBookingRole(booking, user)) return null;
    if (booking.status === "PENDING_PAYMENT") return { booking, handovers: [] };
    const [contractDto, handovers, review] = await Promise.all([
      optionalApiRequest<ContractApiDto>(`/bookings/${id}/contract`, { signal }),
      apiRequest<HandoverApiDto[]>(`/bookings/${id}/handovers`, { signal }),
      booking.status === "COMPLETED" ? optionalApiRequest<Review>(`/bookings/${id}/review`, { signal }) : undefined,
    ]);
    return {
      booking,
      contract: contractDto ? mapContract(contractDto) : undefined,
      handovers: handovers.map(mapHandover),
      review: review ?? undefined,
    };
  }

  const state = rentalState();
  const booking = state.bookings.find((entry) => entry.id === id);
  if (!booking) return null;
  const role = getBookingRole(booking, user);
  if (!role) return null;
  const contract = state.contracts.find((entry) => entry.bookingId === id);
  const contactAllowed = contract?.status === "SIGNED" &&
    (booking.status === "CONFIRMED" || booking.status === "IN_PROGRESS");
  const counterpartId = role === "HOST" ? booking.renterId : booking.hostId;
  const counterpartPhone = contactAllowed ? listDemoUsers().find((entry) => entry.id === counterpartId)?.phone : null;
  return {
    booking,
    contract: contract ? { ...contract, counterpartPhone: counterpartPhone ?? undefined } : undefined,
    handovers: state.handovers.filter((entry) => entry.bookingId === id),
    review: state.reviews.find((entry) => entry.bookingId === id && entry.vehicleId === booking.vehicleId),
  };
}

export interface PaymentConfig {
  simulationEnabled: boolean;
  vnpayEnabled: boolean;
}

export interface VnpayCreateResponse {
  paymentId: number;
  bookingId: number;
  txnRef: string;
  amount: number;
  paymentUrl: string;
}

export interface VnpayResultResponse {
  paymentId: number;
  bookingId: number;
  bookingStatus: BookingStatus;
  paymentStatus: "PENDING" | "COMPLETED" | "FAILED";
  txnRef: string;
  gatewayTransactionId: string | null;
  amount: number;
  responseCode: string;
  message: string;
}

export async function getPaymentConfig(signal?: AbortSignal): Promise<PaymentConfig> {
  if (DEMO_MODE) return { simulationEnabled: true, vnpayEnabled: false };
  return apiRequest<PaymentConfig>("/payments/config", { signal });
}

export async function createVnpayPayment(bookingId: number): Promise<VnpayCreateResponse> {
  if (DEMO_MODE) throw new Error("VNPay chỉ khả dụng khi tắt chế độ demo.");
  return apiRequest<VnpayCreateResponse>("/payments/vnpay", {
    method: "POST",
    body: JSON.stringify({ bookingId }),
  });
}

export async function quickMockPayment(bookingId: number): Promise<{ id: number; status: string; gatewayTransactionId: string | null }> {
  if (DEMO_MODE) throw new Error("API này chỉ dùng khi chạy backend thật.");
  return apiRequest("/payments/mock", {
    method: "POST",
    body: JSON.stringify({ bookingId }),
  });
}

export interface HostEarningItem {
  bookingId: number;
  bookingCode: string;
  vehicleTitle: string;
  pickupTime: string;
  returnTime: string;
  totalAmount: number;
  onlineHoldAmount: number;
  directPayAmount: number;
  platformFee: number;
  payoutAmount: number;
  payoutStatus: "ELIGIBLE" | "PENDING" | "COMPLETED" | "NOT_APPLICABLE" | "FAILED";
  payoutTransactionId: number | null;
  payoutGateway: "MOCK" | "VNPAY" | null;
  gatewayTransactionId: string | null;
}

export async function getHostEarnings(signal?: AbortSignal): Promise<HostEarningItem[]> {
  if (DEMO_MODE) return [];
  return apiRequest<HostEarningItem[]>("/payments/host/earnings", { signal });
}

export async function requestHostPayout(bookingId: number): Promise<{ id: number; status: string }> {
  if (DEMO_MODE) throw new Error("Chức năng này chỉ khả dụng khi kết nối backend.");
  return apiRequest("/payments/host/payout-requests", {
    method: "POST",
    body: JSON.stringify({ bookingId }),
  });
}

export interface AdminPaymentSummary {
  totalInflow: number;
  escrowHeld: number;
  totalOutflowCompleted: number;
  totalOutflowPending: number;
  netRevenue: number;
  recordedRefunds: number;
  recordedHostPayouts: number;
  unrequestedPayoutAmount: number;
  unrequestedPayoutCount: number;
  pendingPayoutCount: number;
}

export interface AdminTransactionItem {
  id: number;
  bookingId: number;
  bookingCode: string;
  userId: number;
  userName: string;
  type: "DEPOSIT" | "REFUND" | "HOST_PAYOUT";
  gateway: "MOCK" | "VNPAY";
  amount: number;
  status: "PENDING" | "COMPLETED" | "FAILED";
  gatewayTransactionId: string | null;
  idempotencyKey: string;
  createdAt: string;
}

export async function getAdminPaymentSummary(signal?: AbortSignal): Promise<AdminPaymentSummary> {
  return apiRequest<AdminPaymentSummary>("/admin/payments/summary", { signal });
}

export interface BookingStatistics {
  throughDate: string;
  counts: { date: string; status: BookingStatus; total: number }[];
}

export async function getAdminBookingStatistics(signal?: AbortSignal): Promise<BookingStatistics> {
  if (!DEMO_MODE) return apiRequest<BookingStatistics>("/admin/booking-statistics", { signal });
  const today = Date.now();
  const throughDate = vietnamInputTime(today).slice(0, 10);
  const firstDate = vietnamInputTime(today - 29 * DAY_MS).slice(0, 10);
  const counts = rentalState().bookings.flatMap((booking) => {
    const created = rentalTime(booking.createdAt);
    if (!Number.isFinite(created)) return [];
    const date = vietnamInputTime(created).slice(0, 10);
    return date >= firstDate && date <= throughDate ? [{ date, status: booking.status, total: 1 }] : [];
  });
  return { throughDate, counts };
}

export async function getAdminTransactions(
  filters: { type?: string; status?: string; bookingCode?: string; gatewayTxId?: string },
  signal?: AbortSignal,
): Promise<AdminTransactionItem[]> {
  const params = new URLSearchParams();
  if (filters.type) params.set("type", filters.type);
  if (filters.status) params.set("status", filters.status);
  if (filters.bookingCode?.trim()) params.set("bookingCode", filters.bookingCode.trim());
  if (filters.gatewayTxId?.trim()) params.set("gatewayTxId", filters.gatewayTxId.trim());
  const qs = params.toString();
  return apiRequest<AdminTransactionItem[]>(`/admin/payments/transactions${qs ? `?${qs}` : ""}`, { signal });
}

export async function approveAdminPayout(txId: number, gatewayTransactionId?: string): Promise<void> {
  await apiRequest(`/admin/payments/transactions/${txId}/approve`, {
    method: "POST",
    body: JSON.stringify({ gatewayTransactionId: gatewayTransactionId?.trim() || null }),
  });
}

export async function createAdminPayoutVnpay(txId: number): Promise<VnpayCreateResponse> {
  return apiRequest<VnpayCreateResponse>(`/admin/payments/transactions/${txId}/vnpay`, {
    method: "POST",
  });
}

export async function verifyAdminPayoutVnpayReturn(queryString: string, signal?: AbortSignal): Promise<VnpayResultResponse> {
  const qs = queryString.startsWith("?") ? queryString : `?${queryString}`;
  return apiRequest<VnpayResultResponse>(`/admin/payments/vnpay/return${qs}`, { signal });
}

export async function verifyVnpayReturn(queryString: string, signal?: AbortSignal): Promise<VnpayResultResponse> {
  if (DEMO_MODE) throw new Error("VNPay chỉ khả dụng khi tắt chế độ demo.");
  const qs = queryString.startsWith("?") ? queryString : `?${queryString}`;
  return apiRequest<VnpayResultResponse>(`/payments/vnpay/return${qs}`, { signal });
}

export async function createContract(
  id: number,
  user: User,
  collateralType: CollateralType,
  collateralNote: string,
): Promise<void> {
  if (!DEMO_MODE) {
    await apiRequest<ContractApiDto>(`/bookings/${id}/contract`, {
      method: "POST",
      body: JSON.stringify({ collateralType, collateralNote }),
    });
    return;
  }
  await transact((state) => {
    const { booking, role } = ownedBooking(state, id, user);
    if (role !== "HOST" || booking.status !== "CONFIRMED" ||
      state.contracts.some((contract) => contract.bookingId === id)) {
      throw new Error("Chỉ chủ xe mới có thể tạo hợp đồng cho đơn đã xác nhận.");
    }
    state.contracts.push({
      id: nextId(state.contracts), bookingId: id, contractCode: "HD-" + id.toString(36).toUpperCase(),
      collateralType, collateralNote: collateralNote.trim(), status: "DRAFT",
    });
  });
}

export async function signContract(id: number, user: User): Promise<void> {
  if (!DEMO_MODE) {
    await apiRequest<ContractApiDto>(`/bookings/${id}/contract/sign`, { method: "POST" });
    return;
  }
  return transact((state) => {
    const { booking, role } = ownedBooking(state, id, user);
    const index = state.contracts.findIndex((contract) => contract.bookingId === id);
    const contract = state.contracts[index];
    if (!contract || booking.status !== "CONFIRMED" || contract.status === "VOIDED" ||
      (role === "HOST" ? contract.hostConfirmedAt : contract.renterConfirmedAt)) {
      throw new Error("Hợp đồng không còn chờ chữ ký của bạn.");
    }
    const now = new Date().toISOString();
    const hostConfirmedAt = role === "HOST" ? now : contract.hostConfirmedAt;
    const renterConfirmedAt = role === "RENTER" ? now : contract.renterConfirmedAt;
    state.contracts[index] = { ...contract, hostConfirmedAt, renterConfirmedAt,
      status: hostConfirmedAt && renterConfirmedAt ? "SIGNED" : hostConfirmedAt ? "HOST_CONFIRMED" : "DRAFT" };
    notify(state, role === "HOST" ? booking.renterId : booking.hostId, booking, "CONTRACT", "Đối tác đã đồng ý hợp đồng");
  });
}

function handoverTypeFor(status: BookingStatus): HandoverType | null {
  if (status === "CONFIRMED") return "CHECK_IN";
  if (status === "IN_PROGRESS") return "CHECK_OUT";
  return null;
}

export function getHandoverType(booking: Booking, contract?: RentalContract) {
  return contract?.status === "SIGNED" ? handoverTypeFor(booking.status) : null;
}

export function saveHandover(id: number, user: User, input: {
  handoverType: HandoverType; odoReading: number; fuelLevelPct: number; conditionNotes: string;
}): Promise<void> {
  if (!DEMO_MODE) {
    return apiRequest<HandoverApiDto>(`/bookings/${id}/handovers`, {
      method: "POST",
      body: JSON.stringify({
        type: input.handoverType,
        odoReading: input.odoReading,
        fuelLevelPct: input.fuelLevelPct,
        conditionNotes: input.conditionNotes,
      }),
    }).then(() => undefined);
  }
  return transact((state) => {
    const { booking, role } = ownedBooking(state, id, user);
    const contract = state.contracts.find((entry) => entry.bookingId === id);
    const last = state.handovers.find((entry) => entry.bookingId === id && entry.handoverType === "CHECK_IN");
    if (role !== "HOST" || getHandoverType(booking, contract) !== input.handoverType ||
      state.handovers.some((entry) => entry.bookingId === id && entry.handoverType === input.handoverType)) {
      throw new Error("Chủ xe chỉ có thể lập biên bản cho bước giao nhận hiện tại.");
    }
    const minimumOdo = input.handoverType === "CHECK_OUT" ? (last?.odoReading ?? 0) : 0;
    if (!Number.isInteger(input.odoReading) || input.odoReading < minimumOdo ||
      !Number.isInteger(input.fuelLevelPct) || input.fuelLevelPct < 0 || input.fuelLevelPct > 100) {
      throw new Error("ODO hoặc mức nhiên liệu không hợp lệ.");
    }
    const now = new Date().toISOString();
    state.handovers.push({ ...input, id: nextId(state.handovers), bookingId: id,
      conditionNotes: input.conditionNotes.trim(), hostConfirmedAt: now, createdAt: now });
    notify(state, booking.renterId, booking, "HANDOVER", "Có biên bản giao nhận cần xác nhận");
  });
}

export function confirmHandover(id: number, user: User, recordId: number): Promise<void> {
  if (!DEMO_MODE) {
    return apiRequest<HandoverApiDto>(`/bookings/${id}/handovers/${recordId}/confirm`, {
      method: "POST",
    }).then(() => undefined);
  }
  return transact((state) => {
    const { booking, index, role } = ownedBooking(state, id, user);
    const recordIndex = state.handovers.findIndex((entry) => entry.bookingId === id && entry.id === recordId);
    const record = state.handovers[recordIndex];
    if (role !== "RENTER" || !record?.hostConfirmedAt || record.renterConfirmedAt ||
      handoverTypeFor(booking.status) !== record.handoverType) {
      throw new Error("Biên bản này không còn chờ xác nhận.");
    }
    state.handovers[recordIndex] = { ...record, renterConfirmedAt: new Date().toISOString() };
    state.bookings[index] = { ...booking, status: record.handoverType === "CHECK_IN" ? "IN_PROGRESS" : "COMPLETED" };
    notify(state, booking.hostId, booking, "HANDOVER", "Khách thuê đã xác nhận biên bản giao nhận");
  });
}

export async function getReviewsByVehicleId(vehicleId: number, signal?: AbortSignal): Promise<Review[]> {
  if (!DEMO_MODE) return apiRequest<Review[]>(`/vehicles/${vehicleId}/reviews`, { signal });
  return rentalState().reviews.filter((review) => review.vehicleId === vehicleId);
}

export async function createReview(id: number, user: User, rating: number, comment: string): Promise<Review | void> {
  if (!DEMO_MODE) {
    return apiRequest<Review>(`/bookings/${id}/reviews`, {
      method: "POST",
      body: JSON.stringify({ rating, comment }),
    });
  }
  return transact((state) => {
    const { booking, role } = ownedBooking(state, id, user);
    if (role !== "RENTER" || booking.status !== "COMPLETED" ||
      state.reviews.some((review) => review.bookingId === id) || !Number.isInteger(rating) || rating < 1 || rating > 5 || !comment.trim()) {
      throw new Error("Mỗi chuyến đi đã hoàn thành chỉ được khách thuê đánh giá một lần.");
    }
    state.reviews.unshift({ id: nextId(state.reviews), bookingId: id, vehicleId: booking.vehicleId,
      reviewerName: user.fullName, rating, comment: comment.trim(), createdAt: new Date().toISOString() });
  });
}

export async function getNotifications(userId: number, signal?: AbortSignal): Promise<NotificationItem[]> {
  if (!DEMO_MODE) return apiRequest<NotificationItem[]>("/notifications", { signal });
  return rentalState().notifications.filter((item) => item.userId === userId);
}

export async function markNotificationsRead(userId: number, id?: number): Promise<void> {
  if (!DEMO_MODE) {
    await apiRequest<void>(id === undefined ? "/notifications/read-all" : `/notifications/${id}/read`, {
      method: "PATCH",
      body: JSON.stringify({}),
    });
    return;
  }
  return transact((state) => {
    state.notifications = state.notifications.map((item) => item.userId === userId && (id === undefined || item.id === id)
      ? { ...item, isRead: true } : item);
  });
}

import {
  SEED_BOOKINGS,
  SEED_CONTRACTS,
  SEED_DISPUTES,
  SEED_HANDOVERS,
  SEED_NOTIFICATIONS,
  SEED_PROMOTIONS,
  SEED_REVIEWS,
} from "@/data/seed";
import {
  Booking,
  BookingStatus,
  DeliveryType,
  HandoverRecord,
  HandoverType,
  IncidentDispute,
  IncidentType,
  NotificationItem,
  Promotion,
  RentalContract,
  ResolutionMethod,
  Review,
  Vehicle,
} from "@/types/rental";
import { loadFromStorage, saveToStorage } from "./storage";

const BOOKINGS_KEY = "goride_bookings";
const PROMOS_KEY = "goride_promotions";
const CONTRACTS_KEY = "goride_contracts";
const HANDOVERS_KEY = "goride_handovers";
const DISPUTES_KEY = "goride_disputes";
const REVIEWS_KEY = "goride_reviews";
const NOTIFS_KEY = "goride_notifications";

export function getPromotions(): Promotion[] {
  return loadFromStorage<Promotion[]>(PROMOS_KEY, SEED_PROMOTIONS);
}

export function createPromotion(
  payload: Omit<Promotion, "id" | "usedCount">
): Promotion {
  const promos = getPromotions();
  if (promos.some((p) => p.code.toUpperCase() === payload.code.toUpperCase())) {
    throw new Error(`Mã khuyến mãi "${payload.code}" đã tồn tại.`);
  }
  const newPromo: Promotion = {
    ...payload,
    id: Date.now(),
    code: payload.code.trim().toUpperCase(),
    usedCount: 0,
  };
  saveToStorage(PROMOS_KEY, [newPromo, ...promos]);
  return newPromo;
}

export function togglePromotionStatus(id: number): Promotion[] {
  const updated = getPromotions().map((p) =>
    p.id === id ? { ...p, isActive: !p.isActive } : p
  );
  saveToStorage(PROMOS_KEY, updated);
  return updated;
}

export interface PriceCalculation {
  days: number;
  rentalSubtotal: number;
  weekendSurcharge: number;
  deliveryFee: number;
  discountAmount: number;
  platformFee: number;
  totalAmount: number;
  onlineHoldAmount: number;
  directPayAmount: number;
  promoError?: string;
}

export function calculateBookingPrice(params: {
  vehicle: Vehicle;
  pickupTime: string;
  returnTime: string;
  deliveryType: DeliveryType;
  promoCode?: string;
}): PriceCalculation {
  const start = new Date(params.pickupTime).getTime();
  const end = new Date(params.returnTime).getTime();
  const diffHours = Math.max(24, (end - start) / (1000 * 60 * 60));
  const days = Math.max(1, Math.ceil(diffHours / 24));

  const rentalSubtotal = days * params.vehicle.pricing.baseDailyPrice;
  const weekendSurcharge = 0;
  const deliveryFee =
    params.deliveryType === "DELIVERY"
      ? 5 * params.vehicle.pricing.deliveryFeePerKm
      : 0;

  let discountAmount = 0;
  let promoError: string | undefined;

  if (params.promoCode && params.promoCode.trim()) {
    const code = params.promoCode.trim().toUpperCase();
    const promo = getPromotions().find((p) => p.code === code && p.isActive);
    if (!promo) {
      promoError = "Mã khuyến mãi không hợp lệ hoặc đã hết hạn.";
    } else if (rentalSubtotal < promo.minOrderValue) {
      promoError = `Đơn tối thiểu ${promo.minOrderValue.toLocaleString("vi-VN")}đ để áp dụng.`;
    } else if (promo.discountType === "PERCENT") {
      const raw = (rentalSubtotal * promo.discountValue) / 100;
      discountAmount = promo.maxDiscountAmount
        ? Math.min(raw, promo.maxDiscountAmount)
        : raw;
    } else {
      discountAmount = promo.discountValue;
    }
  }

  const platformFee = Math.round(rentalSubtotal * 0.05);
  const totalAmount = Math.max(
    0,
    rentalSubtotal +
      weekendSurcharge +
      deliveryFee +
      platformFee -
      discountAmount
  );
  const onlineHoldAmount = Math.round(
    (totalAmount * params.vehicle.pricing.reservationDepositPct) / 100
  );
  const directPayAmount = totalAmount - onlineHoldAmount;

  return {
    days,
    rentalSubtotal,
    weekendSurcharge,
    deliveryFee,
    discountAmount,
    platformFee,
    totalAmount,
    onlineHoldAmount,
    directPayAmount,
    promoError,
  };
}

export function getBookings(): Booking[] {
  return loadFromStorage<Booking[]>(BOOKINGS_KEY, SEED_BOOKINGS);
}

export function getBookingById(id: number): Booking | undefined {
  return getBookings().find((b) => b.id === id);
}

export function createBooking(payload: {
  renterId: number;
  renterName: string;
  vehicle: Vehicle;
  pickupTime: string;
  returnTime: string;
  deliveryType: DeliveryType;
  deliveryAddress?: string;
  promoCode?: string;
}): Booking {
  const calc = calculateBookingPrice({
    vehicle: payload.vehicle,
    pickupTime: payload.pickupTime,
    returnTime: payload.returnTime,
    deliveryType: payload.deliveryType,
    promoCode: payload.promoCode,
  });

  const bookings = getBookings();
  const newId = Date.now();
  const primaryImg =
    payload.vehicle.images.find((i) => i.isPrimary)?.imageUrl ||
    payload.vehicle.images[0]?.imageUrl ||
    "";

  const newBooking: Booking = {
    id: newId,
    bookingCode: `BK-${String(newId).slice(-6)}`,
    renterId: payload.renterId,
    renterName: payload.renterName,
    hostId: payload.vehicle.hostId,
    hostName: payload.vehicle.hostName,
    vehicleId: payload.vehicle.id,
    vehicleTitle: `${payload.vehicle.brandName} ${payload.vehicle.modelName} (${payload.vehicle.manufactureYear})`,
    vehicleImage: primaryImg,
    licensePlate: payload.vehicle.licensePlate,
    pickupTime: payload.pickupTime,
    returnTime: payload.returnTime,
    deliveryType: payload.deliveryType,
    deliveryAddress: payload.deliveryAddress,
    promotionCode:
      payload.promoCode && !calc.promoError
        ? payload.promoCode.trim().toUpperCase()
        : undefined,
    rentalSubtotal: calc.rentalSubtotal,
    weekendSurcharge: calc.weekendSurcharge,
    deliveryFee: calc.deliveryFee,
    discountAmount: calc.discountAmount,
    platformFee: calc.platformFee,
    totalAmount: calc.totalAmount,
    onlineHoldAmount: calc.onlineHoldAmount,
    directPayAmount: calc.directPayAmount,
    status: "CONFIRMED",
    createdAt: new Date().toISOString(),
  };

  saveToStorage(BOOKINGS_KEY, [newBooking, ...bookings]);

  const contracts = getContracts();
  const newContract: RentalContract = {
    id: Date.now() + 1,
    bookingId: newId,
    contractCode: `HD-${String(newId).slice(-6)}`,
    collateralType: "MOTORBIKE_AND_REG",
    collateralNote: "Xe máy + cà vẹt gốc hoặc 15.000.000đ tiền mặt",
    status: "DRAFT",
  };
  saveToStorage(CONTRACTS_KEY, [newContract, ...contracts]);

  return newBooking;
}

export function updateBookingStatus(
  bookingId: number,
  status: BookingStatus
): Booking[] {
  const updated = getBookings().map((b) =>
    b.id === bookingId ? { ...b, status } : b
  );
  saveToStorage(BOOKINGS_KEY, updated);
  return updated;
}

export function getContracts(): RentalContract[] {
  return loadFromStorage<RentalContract[]>(CONTRACTS_KEY, SEED_CONTRACTS);
}

export function getContractByBookingId(
  bookingId: number
): RentalContract | undefined {
  return getContracts().find((c) => c.bookingId === bookingId);
}

export function signContract(
  bookingId: number,
  role: "HOST" | "RENTER"
): RentalContract | undefined {
  const contracts = getContracts();
  let result: RentalContract | undefined;
  const now = new Date().toISOString();

  const updated = contracts.map((c) => {
    if (c.bookingId !== bookingId) return c;
    const hostConfirmedAt = role === "HOST" ? now : c.hostConfirmedAt;
    const renterConfirmedAt = role === "RENTER" ? now : c.renterConfirmedAt;
    const status =
      hostConfirmedAt && renterConfirmedAt
        ? "SIGNED"
        : hostConfirmedAt
        ? "HOST_CONFIRMED"
        : c.status;
    result = { ...c, hostConfirmedAt, renterConfirmedAt, status };
    return result;
  });

  saveToStorage(CONTRACTS_KEY, updated);
  return result;
}

export function getHandoversByBookingId(bookingId: number): HandoverRecord[] {
  return loadFromStorage<HandoverRecord[]>(
    HANDOVERS_KEY,
    SEED_HANDOVERS
  ).filter((h) => h.bookingId === bookingId);
}

export function createHandoverRecord(payload: {
  bookingId: number;
  handoverType: HandoverType;
  odoReading: number;
  fuelLevelPct: number;
  conditionNotes: string;
}): HandoverRecord {
  const all = loadFromStorage<HandoverRecord[]>(HANDOVERS_KEY, SEED_HANDOVERS);
  const record: HandoverRecord = {
    id: Date.now(),
    bookingId: payload.bookingId,
    handoverType: payload.handoverType,
    odoReading: payload.odoReading,
    fuelLevelPct: payload.fuelLevelPct,
    conditionNotes: payload.conditionNotes,
    hostConfirmedAt: new Date().toISOString(),
    renterConfirmedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  saveToStorage(HANDOVERS_KEY, [...all, record]);
  return record;
}

export function getDisputes(): IncidentDispute[] {
  return loadFromStorage<IncidentDispute[]>(DISPUTES_KEY, SEED_DISPUTES);
}

export function createDispute(payload: {
  bookingId: number;
  bookingCode: string;
  reportedByName: string;
  incidentType: IncidentType;
  description: string;
  proposedAmount: number;
}): IncidentDispute {
  const all = getDisputes();
  const item: IncidentDispute = {
    id: Date.now(),
    ...payload,
    hostConfirmed: true,
    renterConfirmed: false,
    createdAt: new Date().toISOString(),
  };
  saveToStorage(DISPUTES_KEY, [item, ...all]);
  return item;
}

export function resolveDispute(
  id: number,
  method: ResolutionMethod,
  agreedAmount: number
): IncidentDispute[] {
  const updated = getDisputes().map((d) =>
    d.id === id
      ? {
          ...d,
          resolutionMethod: method,
          agreedAmount,
          hostConfirmed: true,
          renterConfirmed: true,
          resolvedAt: new Date().toISOString(),
        }
      : d
  );
  saveToStorage(DISPUTES_KEY, updated);
  return updated;
}

export function getReviewsByVehicleId(vehicleId: number): Review[] {
  return loadFromStorage<Review[]>(REVIEWS_KEY, SEED_REVIEWS).filter(
    (r) => r.vehicleId === vehicleId
  );
}

export function createReview(payload: {
  bookingId: number;
  vehicleId: number;
  reviewerName: string;
  rating: number;
  comment: string;
}): Review {
  const all = loadFromStorage<Review[]>(REVIEWS_KEY, SEED_REVIEWS);
  const item: Review = {
    id: Date.now(),
    ...payload,
    createdAt: new Date().toISOString(),
  };
  saveToStorage(REVIEWS_KEY, [item, ...all]);
  return item;
}

export function getNotifications(): NotificationItem[] {
  return loadFromStorage<NotificationItem[]>(NOTIFS_KEY, SEED_NOTIFICATIONS);
}

export function markNotificationRead(id: number): NotificationItem[] {
  const updated = getNotifications().map((n) =>
    n.id === id ? { ...n, isRead: true } : n
  );
  saveToStorage(NOTIFS_KEY, updated);
  return updated;
}

export function markAllNotificationsRead(): NotificationItem[] {
  const updated = getNotifications().map((n) => ({ ...n, isRead: true }));
  saveToStorage(NOTIFS_KEY, updated);
  return updated;
}

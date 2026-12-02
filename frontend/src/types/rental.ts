import { BodyType, FuelType, TransmissionType } from "./catalog";

export type UserRole = "RENTER" | "HOST" | "STAFF" | "ADMIN";
export type UserStatus = "ACTIVE" | "SUSPENDED" | "BANNED";
export type AuthProvider = "LOCAL" | "GOOGLE";
export type DocType = "CITIZEN_ID" | "DRIVER_LICENSE";
export type VerificationStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface User {
  id: number;
  email: string | null;
  phone: string | null;
  fullName: string;
  avatarUrl?: string | null;
  authProvider: AuthProvider;
  role: UserRole;
  roles?: UserRole[];
  status: UserStatus;
  reputationScore: number;
  createdAt: string;
}

export interface UserDocument {
  id: number;
  userId: number;
  userName?: string;
  docType: DocType;
  docNumber: string;
  frontImageUrl: string;
  backImageUrl: string;
  expiryDate?: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  createdAt: string;
}

export type VehicleStatus =
  | "PENDING"
  | "ACTIVE"
  | "MAINTENANCE"
  | "REJECTED"
  | "INACTIVE";

export type ImageCategory = "EXTERIOR" | "INTERIOR" | "REGISTRATION_PAPER";

export interface VehicleImage {
  id: number;
  imageUrl: string;
  imageCategory: ImageCategory;
  isPrimary: boolean;
  sortOrder: number;
}

export interface VehiclePricingRule {
  baseDailyPrice: number;
  weekendSurchargePct: number;
  dailyKmLimit: number;
  extraKmFee: number;
  overtimeHourlyFee: number;
  deliveryFeePerKm: number;
  maxDeliveryKm: number;
  reservationDepositPct: number;
}

export interface VehicleAvailabilityBlock {
  id: number;
  start: string;
  end: string;
}

export interface Vehicle {
  id: number;
  hostId: number;
  hostName: string;
  hostReputation: number;
  modelId: number;
  brandName: string;
  modelName: string;
  bodyType: BodyType;
  seats: number;
  transmission: TransmissionType;
  fuelType: FuelType;
  licensePlate: string;
  manufactureYear: number;
  color: string;
  description: string;
  addressText: string;
  district: string;
  city: string;
  currentOdo: number;
  status: VehicleStatus;
  rejectionReason?: string;
  images: VehicleImage[];
  featureNames: string[];
  pricing: VehiclePricingRule;
  ratingAvg: number;
  tripCount: number;
  availabilityBlocks?: VehicleAvailabilityBlock[];
}

export type DiscountType = "PERCENT" | "FIXED";
export type DeliveryType = "SELF_PICKUP" | "DELIVERY";
export type BookingStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "DISPUTED";

export interface Promotion {
  id: number;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderValue: number;
  validFrom: string;
  validTo: string;
  usageLimit: number;
  usedCount: number;
  isActive: boolean;
}

export interface Booking {
  id: number;
  bookingCode: string;
  renterId: number;
  renterName: string;
  hostId: number;
  hostName: string;
  vehicleId: number;
  vehicleTitle: string;
  vehicleImage: string;
  licensePlate: string;
  pickupTime: string;
  returnTime: string;
  deliveryType: DeliveryType;
  deliveryAddress?: string;
  promotionCode?: string;
  rentalSubtotal: number;
  weekendSurcharge: number;
  deliveryFee: number;
  discountAmount: number;
  platformFee: number;
  totalAmount: number;
  onlineHoldAmount: number;
  directPayAmount: number;
  status: BookingStatus;
  createdAt: string;
}

export type CollateralType = "CASH" | "MOTORBIKE_AND_REG" | "NONE";
export type ContractStatus = "DRAFT" | "HOST_CONFIRMED" | "SIGNED" | "VOIDED";
export type HandoverType = "CHECK_IN" | "CHECK_OUT";
export type IncidentType = "DAMAGE" | "TRAFFIC_FINE" | "LATE_RETURN";
export type ResolutionMethod =
  | "SELF_SETTLED"
  | "INSURANCE"
  | "UNRESOLVED_REPORT";

export interface RentalContract {
  id: number;
  bookingId: number;
  contractCode: string;
  collateralType: CollateralType;
  collateralNote?: string;
  hostConfirmedAt?: string;
  renterConfirmedAt?: string;
  status: ContractStatus;
}

export interface HandoverRecord {
  id: number;
  bookingId: number;
  handoverType: HandoverType;
  odoReading: number;
  fuelLevelPct: number;
  conditionNotes: string;
  hostConfirmedAt?: string;
  renterConfirmedAt?: string;
  createdAt: string;
}

export interface IncidentDispute {
  id: number;
  bookingId: number;
  bookingCode: string;
  reportedByName: string;
  incidentType: IncidentType;
  description: string;
  proposedAmount: number;
  agreedAmount?: number;
  hostConfirmed: boolean;
  renterConfirmed: boolean;
  resolutionMethod?: ResolutionMethod;
  resolvedAt?: string;
  previousBookingStatus?: Extract<BookingStatus, "IN_PROGRESS" | "COMPLETED">;
  createdAt: string;
}

export interface Review {
  id: number;
  bookingId: number;
  vehicleId: number;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  userId: number;
  type: string;
  title: string;
  content: string;
  isRead: boolean;
  bookingId?: number;
  createdAt: string;
}

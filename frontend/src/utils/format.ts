import { BodyType, FuelType, TransmissionType } from "@/types/catalog";
import { rentalTime } from "./rentalTime";
import {
  BookingStatus,
  ContractStatus,
  DocType,
  IncidentType,
  ResolutionMethod,
  VehicleStatus,
  VerificationStatus,
} from "@/types/rental";

export function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(amount);
}

export function formatDateTime(value: string): string {
  if (!value) return "";
  const date = new Date(rentalTime(value));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  SEDAN: "Sedan",
  SUV: "SUV / Gầm cao",
  MPV: "MPV / Đa dụng",
  HATCHBACK: "Hatchback",
  PICKUP: "Bán tải",
};

export const TRANSMISSION_LABELS: Record<TransmissionType, string> = {
  AUTO: "Số tự động",
  MANUAL: "Số sàn",
};

export const FUEL_TYPE_LABELS: Record<FuelType, string> = {
  GASOLINE: "Xăng",
  DIESEL: "Dầu Diesel",
  ELECTRIC: "Xe điện",
  HYBRID: "Hybrid",
};

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; className: string }
> = {
  PENDING_PAYMENT: {
    label: "Chờ thanh toán",
    className: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  CONFIRMED: {
    label: "Đã xác nhận",
    className: "bg-sky-50 text-sky-700 border border-sky-200",
  },
  IN_PROGRESS: {
    label: "Đang trong chuyến",
    className: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  COMPLETED: {
    label: "Hoàn thành",
    className: "bg-slate-100 text-slate-700 border border-slate-200",
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "bg-rose-50 text-rose-700 border border-rose-200",
  },
  DISPUTED: {
    label: "Đang xử lý sự cố",
    className: "bg-orange-50 text-orange-700 border border-orange-200",
  },
};

export const VEHICLE_STATUS_META: Record<
  VehicleStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Chờ duyệt",
    className: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  ACTIVE: {
    label: "Đang hoạt động",
    className: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  MAINTENANCE: {
    label: "Đang bảo trì",
    className: "bg-slate-100 text-slate-700 border border-slate-200",
  },
  REJECTED: {
    label: "Từ chối",
    className: "bg-rose-50 text-rose-700 border border-rose-200",
  },
  INACTIVE: {
    label: "Tạm ẩn",
    className: "bg-slate-100 text-slate-500 border border-slate-200",
  },
};

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Chờ kiểm duyệt",
    className: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  APPROVED: {
    label: "Đã xác minh",
    className: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  REJECTED: {
    label: "Không đạt",
    className: "bg-rose-50 text-rose-700 border border-rose-200",
  },
};

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  DRAFT: "Bản nháp",
  HOST_CONFIRMED: "Chủ xe đã ký",
  SIGNED: "Hai bên đã ký",
  VOIDED: "Đã hủy",
};

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  CITIZEN_ID: "Căn cước công dân",
  DRIVER_LICENSE: "Giấy phép lái xe",
};

export const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  DAMAGE: "Hư hỏng / Va quẹt",
  TRAFFIC_FINE: "Phạt nguội",
  LATE_RETURN: "Trả xe trễ",
};

export const RESOLUTION_LABELS: Record<ResolutionMethod, string> = {
  SELF_SETTLED: "Hai bên tự thỏa thuận",
  INSURANCE: "Chuyển bảo hiểm",
  UNRESOLVED_REPORT: "Lập biên bản chưa thống nhất",
};

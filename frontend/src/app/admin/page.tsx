"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  Car,
  CarFront,
  FileCheck2,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import CashFlowOverview from "@/components/admin/CashFlowOverview";
import BookingStatistics from "@/components/admin/BookingStatistics";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { getAllDocuments } from "@/services/authService";
import { getAdminPaymentSummary, listAdminPromotions, type AdminPaymentSummary } from "@/services/bookingService";
import { getAdminUsers } from "@/services/adminUserService";
import { DEMO_MODE } from "@/services/demoMode";
import {
  checkHealth,
  getCarModels,
  getFeatures,
} from "@/services/catalogService";
import { getAdminVehicles } from "@/services/vehicleService";
import { HealthStatus } from "@/types/catalog";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  useBrowserStorage();
  const canManage = user?.role === "ADMIN";
  const userId = user?.id;
  const userRole = user?.role;
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [carModelCount, setCarModelCount] = useState(0);
  const [featureCount, setFeatureCount] = useState(0);
  const [userCount, setUserCount] = useState<number | null>(null);
  const [userCountError, setUserCountError] = useState(false);
  const [pendingKyc, setPendingKyc] = useState<number | null>(null);
  const [kycError, setKycError] = useState(false);
  const [pendingVehicles, setPendingVehicles] = useState<number | null>(null);
  const [vehiclesError, setVehiclesError] = useState(false);
  const [cashFlow, setCashFlow] = useState<AdminPaymentSummary | null>(null);
  const [cashFlowError, setCashFlowError] = useState(false);
  const [promoCount, setPromoCount] = useState<number | null>(null);

  useEffect(() => {
    checkHealth()
      .then((data) => {
        setHealth(data);
        setHealthError(false);
      })
      .catch(() => setHealthError(true));

    if (!canManage) return;

    const controller = new AbortController();
    listAdminPromotions(controller.signal)
      .then((promotions) => {
        if (!controller.signal.aborted) setPromoCount(promotions.filter((promo) => promo.isActive).length);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPromoCount(null);
      });
    getAdminUsers({ query: "", role: "", status: "" }, controller.signal)
      .then((users) => {
        setUserCount(users.length);
        setUserCountError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setUserCount(null);
          setUserCountError(true);
        }
      });
    getCarModels()
      .then((list) => setCarModelCount(list.length))
      .catch(() => {});

    getFeatures()
      .then((list) => setFeatureCount(list.length))
      .catch(() => {});
    return () => controller.abort();
  }, [canManage]);

  useEffect(() => {
    if (!userId || (userRole !== "ADMIN" && userRole !== "STAFF")) return;
    const controller = new AbortController();
    getAdminVehicles("PENDING", controller.signal)
      .then((vehicles) => {
        setPendingVehicles(vehicles.length);
        setVehiclesError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setPendingVehicles(null);
          setVehiclesError(true);
        }
      });
    getAllDocuments(controller.signal)
      .then((documents) => setPendingKyc(documents.filter((doc) => doc.verificationStatus === "PENDING").length))
      .catch(() => {
        if (!controller.signal.aborted) setKycError(true);
      });
    return () => controller.abort();
  }, [userId, userRole]);

  useEffect(() => {
    if (!userId || userRole !== "ADMIN" || DEMO_MODE) return;
    const controller = new AbortController();
    getAdminPaymentSummary(controller.signal)
      .then(setCashFlow)
      .catch(() => {
        if (!controller.signal.aborted) setCashFlowError(true);
      });
    return () => controller.abort();
  }, [userId, userRole]);

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-emerald-200/80 bg-linear-to-r from-emerald-100/70 to-white p-5 sm:p-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Tổng quan vận hành
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Theo dõi đơn thuê, dòng tiền, hồ sơ và xe cần kiểm duyệt.
        </p>
      </header>

      <BookingStatistics />

      {canManage && !DEMO_MODE && (cashFlow ? (
        <CashFlowOverview summary={cashFlow} href="/admin/payments" />
      ) : (
        <p role={cashFlowError ? "alert" : "status"} className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-700">
          {cashFlowError ? "Không tải được thống kê dòng tiền." : "Đang tải thống kê dòng tiền…"}
          {cashFlowError && <Link href="/admin/payments" className="ml-2 font-semibold text-emerald-700 underline">Mở sổ giao dịch</Link>}
        </p>
      ))}

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>Trạng thái máy chủ dịch vụ</span>
          <Activity className="h-4 w-4 text-emerald-600" />
        </div>
        <div className="mt-2">
          {healthError ? (
            <span className="text-sm font-medium text-amber-600">
              Máy chủ chưa phản hồi
            </span>
          ) : health ? (
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span className="text-lg font-bold text-slate-900">
                {health.status === "DEMO" ? "Chế độ demo" : `Hoạt động (${health.status})`}
              </span>
            </div>
          ) : (
            <span className="text-sm text-slate-400">Đang kiểm tra...</span>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {canManage && <>
        <Link
          href="/admin/users"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>{userCountError ? "Không tải được tài khoản" : "Tài khoản"}</span><Users className="h-4 w-4 text-emerald-600" />
          </div>
            <p className="mt-3 text-2xl font-bold">{userCount ?? "—"}</p>
        </Link>
        <Link
          href="/admin/car-models"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Dòng xe</span>
            <Car className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {carModelCount}
          </p>
        </Link>

        <Link
          href="/admin/features"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Tiện nghi</span>
            <Sparkles className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {featureCount}
          </p>
        </Link>

        </>}
        <Link
          href="/admin/vehicles"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>{vehiclesError ? "Không tải được xe chờ duyệt" : "Xe chờ duyệt"}</span>
            <CarFront className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {pendingVehicles ?? "—"}
          </p>
        </Link>

        <Link
          href="/admin/kyc"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>{kycError ? "Không tải được giấy tờ cá nhân" : "Giấy tờ cá nhân chờ duyệt"}</span>
            <FileCheck2 className="h-4 w-4 text-sky-500" />
          </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">{pendingKyc ?? "—"}</p>
        </Link>

        {canManage && <Link
          href="/admin/promotions"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Mã khuyến mãi đang bật</span>
            <Tag className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{promoCount ?? "—"}</p>
        </Link>}
      </div>
    </div>
  );
}

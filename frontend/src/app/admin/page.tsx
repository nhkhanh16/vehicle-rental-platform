"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Car,
  CarFront,
  FileCheck2,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { listDemoUsers } from "@/services/demoAccounts";
import { getAllDocuments } from "@/services/authService";
import { getDisputes, getPromotions } from "@/services/bookingService";
import {
  checkHealth,
  getCarModels,
  getFeatures,
} from "@/services/catalogService";
import { getAllVehicles } from "@/services/vehicleService";
import { HealthStatus } from "@/types/catalog";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  useBrowserStorage();
  const canManage = user?.role === "ADMIN";
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [carModelCount, setCarModelCount] = useState(0);
  const [featureCount, setFeatureCount] = useState(0);
  const pendingVehicles = getAllVehicles().filter((vehicle) => vehicle.status === "PENDING").length;
  const pendingKyc = getAllDocuments().filter((doc) => doc.verificationStatus === "PENDING").length;
  const promoCount = getPromotions().filter((promo) => promo.isActive).length;
  const openDisputes = getDisputes().filter((dispute) => !dispute.resolvedAt).length;

  useEffect(() => {
    checkHealth()
      .then((data) => {
        setHealth(data);
        setHealthError(false);
      })
      .catch(() => setHealthError(true));

    if (!canManage) return;

    getCarModels()
      .then((list) => setCarModelCount(list.length))
      .catch(() => {});

    getFeatures()
      .then((list) => setFeatureCount(list.length))
      .catch(() => {});
  }, [canManage]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Tổng quan vận hành
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Theo dõi trạng thái hệ thống và các hạng mục cần kiểm duyệt.
        </p>
      </div>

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
            <span>Tài khoản demo</span><Users className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold">{listDemoUsers().length}</p>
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
            <span>Xe chờ duyệt</span>
            <CarFront className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {pendingVehicles}
          </p>
        </Link>

        <Link
          href="/admin/kyc"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Hồ sơ KYC chờ duyệt</span>
            <FileCheck2 className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{pendingKyc}</p>
        </Link>

        {canManage && <Link
          href="/admin/promotions"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Mã khuyến mãi đang bật</span>
            <Tag className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{promoCount}</p>
        </Link>}

        <Link
          href="/admin/disputes"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Sự cố chưa giải quyết</span>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {openDisputes}
          </p>
        </Link>
      </div>
    </div>
  );
}

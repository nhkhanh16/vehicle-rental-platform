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
} from "lucide-react";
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
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [carModelCount, setCarModelCount] = useState(0);
  const [featureCount, setFeatureCount] = useState(0);
  const [pendingVehicles, setPendingVehicles] = useState(0);
  const [pendingKyc, setPendingKyc] = useState(0);
  const [promoCount, setPromoCount] = useState(0);
  const [openDisputes, setOpenDisputes] = useState(0);

  useEffect(() => {
    checkHealth()
      .then((data) => {
        setHealth(data);
        setHealthError(false);
      })
      .catch(() => setHealthError(true));

    getCarModels()
      .then((list) => setCarModelCount(list.length))
      .catch(() => {});

    getFeatures()
      .then((list) => setFeatureCount(list.length))
      .catch(() => {});

    setPendingVehicles(
      getAllVehicles().filter((v) => v.status === "PENDING").length
    );
    setPendingKyc(
      getAllDocuments().filter((d) => d.verificationStatus === "PENDING").length
    );
    setPromoCount(getPromotions().filter((p) => p.isActive).length);
    setOpenDisputes(getDisputes().filter((d) => !d.resolvedAt).length);
  }, []);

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
                Hoạt động ổn định ({health.status})
              </span>
            </div>
          ) : (
            <span className="text-sm text-slate-400">Đang kiểm tra...</span>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

        <Link
          href="/admin/promotions"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Mã khuyến mãi đang bật</span>
            <Tag className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{promoCount}</p>
        </Link>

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

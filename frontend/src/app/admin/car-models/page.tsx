"use client";

import { FormEvent, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import AdminAccess from "@/components/auth/AdminAccess";
import { useToast } from "@/components/providers/ToastProvider";
import {
  createCarModel,
  deleteCarModel,
  getCarModels,
  updateCarModel,
} from "@/services/catalogService";
import {
  BODY_TYPES,
  BodyType,
  CarModel,
  CarModelRequest,
  FUEL_TYPES,
  FuelType,
  TRANSMISSION_TYPES,
  TransmissionType,
} from "@/types/catalog";
import {
  BODY_TYPE_LABELS,
  FUEL_TYPE_LABELS,
  TRANSMISSION_LABELS,
} from "@/utils/format";

const EMPTY_FORM: CarModelRequest = {
  brandName: "",
  modelName: "",
  bodyType: "SEDAN",
  seats: 5,
  transmission: "AUTO",
  fuelType: "GASOLINE",
};

export default function AdminCarModelsPage() {
  return <AdminAccess adminOnly><CarModelManager /></AdminAccess>;
}

function CarModelManager() {
  const { showToast } = useToast();
  const [models, setModels] = useState<CarModel[]>([]);
  const [form, setForm] = useState<CarModelRequest>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadCarModels() {
    try {
      setLoading(true);
      const data = await getCarModels();
      setModels(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải danh sách");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getCarModels()
      .then((data) => {
        if (active) {
          setModels(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Không thể tải danh sách"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (editingId !== null) {
        await updateCarModel(editingId, form);
        showToast("Đã cập nhật dòng xe.");
      } else {
        await createCarModel(form);
        showToast("Đã thêm dòng xe mới.");
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadCarModels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra");
    } finally {
      setSubmitting(false);
    }
  }

  function handleEdit(item: CarModel) {
    setEditingId(item.id);
    setForm({
      brandName: item.brandName,
      modelName: item.modelName,
      bodyType: item.bodyType,
      seats: item.seats,
      transmission: item.transmission,
      fuelType: item.fuelType,
    });
    setError(null);
  }

  async function handleDelete(id: number) {
    try {
      await deleteCarModel(id);
      setConfirmDeleteId(null);
      showToast("Đã xóa dòng xe.");
      await loadCarModels();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không thể xóa", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Danh mục Dòng xe
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Quản lý các hãng xe, kiểu dáng và thông số kỹ thuật chuẩn.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-5"
      >
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          {editingId !== null
            ? `Cập nhật dòng xe #${editingId}`
            : "Thêm dòng xe mới"}
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Hãng xe *
            </label>
            <input
              type="text"
              required
              placeholder="VD: Toyota, Hyundai"
              value={form.brandName}
              onChange={(e) => setForm({ ...form, brandName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Tên dòng xe *
            </label>
            <input
              type="text"
              required
              placeholder="VD: Camry, Tucson"
              value={form.modelName}
              onChange={(e) => setForm({ ...form, modelName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Kiểu dáng *
            </label>
            <select
              value={form.bodyType}
              onChange={(e) =>
                setForm({ ...form, bodyType: e.target.value as BodyType })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              {BODY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {BODY_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Số chỗ (2 - 16) *
            </label>
            <input
              type="number"
              required
              min={2}
              max={16}
              value={form.seats}
              onChange={(e) =>
                setForm({ ...form, seats: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Hộp số *
            </label>
            <select
              value={form.transmission}
              onChange={(e) =>
                setForm({
                  ...form,
                  transmission: e.target.value as TransmissionType,
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              {TRANSMISSION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TRANSMISSION_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Nhiên liệu *
            </label>
            <select
              value={form.fuelType}
              onChange={(e) =>
                setForm({ ...form, fuelType: e.target.value as FuelType })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              {FUEL_TYPES.map((f) => (
                <option key={f} value={f}>
                  {FUEL_TYPE_LABELS[f]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>
              {submitting
                ? "Đang lưu..."
                : editingId !== null
                ? "Cập nhật"
                : "Thêm mới"}
            </span>
          </button>

          {editingId !== null && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
              <span>Hủy</span>
            </button>
          )}
        </div>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Hãng / Dòng xe</th>
              <th className="px-4 py-3">Kiểu dáng</th>
              <th className="px-4 py-3">Số chỗ</th>
              <th className="px-4 py-3">Hộp số</th>
              <th className="px-4 py-3">Nhiên liệu</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : models.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                  Chưa có dòng xe nào.
                </td>
              </tr>
            ) : (
              models.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 text-slate-500">{item.id}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {item.brandName} {item.modelName}
                  </td>
                  <td className="px-4 py-3">
                    {BODY_TYPE_LABELS[item.bodyType]}
                  </td>
                  <td className="px-4 py-3">{item.seats} chỗ</td>
                  <td className="px-4 py-3">
                    {TRANSMISSION_LABELS[item.transmission]}
                  </td>
                  <td className="px-4 py-3">
                    {FUEL_TYPE_LABELS[item.fuelType]}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {confirmDeleteId === item.id ? (
                      <span className="inline-flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="font-semibold text-rose-600 hover:underline"
                        >
                          Xác nhận xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-slate-500 hover:underline"
                        >
                          Hủy
                        </button>
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="mr-3 inline-flex items-center gap-1 text-sky-600 hover:underline"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="inline-flex items-center gap-1 text-rose-600 hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Xóa</span>
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

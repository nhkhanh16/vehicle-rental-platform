"use client";

import { FormEvent, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import AdminAccess from "@/components/auth/AdminAccess";
import { useToast } from "@/components/providers/ToastProvider";
import {
  createFeature,
  deleteFeature,
  getFeatures,
  updateFeature,
} from "@/services/catalogService";
import { Feature, FeatureRequest } from "@/types/catalog";

const EMPTY_FORM: FeatureRequest = {
  code: "",
  name: "",
  icon: "",
};

export default function AdminFeaturesPage() {
  return <AdminAccess adminOnly><FeatureManager /></AdminAccess>;
}

function FeatureManager() {
  const { showToast } = useToast();
  const [features, setFeatures] = useState<Feature[]>([]);
  const [form, setForm] = useState<FeatureRequest>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadFeatures() {
    try {
      setLoading(true);
      const data = await getFeatures();
      setFeatures(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải danh sách");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getFeatures()
      .then((data) => {
        if (active) {
          setFeatures(data);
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
        await updateFeature(editingId, form);
        showToast("Đã cập nhật tiện nghi.");
      } else {
        await createFeature(form);
        showToast("Đã thêm tiện nghi mới.");
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadFeatures();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra");
    } finally {
      setSubmitting(false);
    }
  }

  function handleEdit(item: Feature) {
    setEditingId(item.id);
    setForm({
      code: item.code,
      name: item.name,
      icon: item.icon || "",
    });
    setError(null);
  }

  async function handleDelete(id: number) {
    try {
      await deleteFeature(id);
      setConfirmDeleteId(null);
      showToast("Đã xóa tiện nghi.");
      await loadFeatures();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không thể xóa", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Danh mục Tiện nghi
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Quản lý các tiện nghi trang bị trên xe cho thuê.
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
            ? `Cập nhật tiện nghi #${editingId}`
            : "Thêm tiện nghi mới"}
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Mã (Code) *
            </label>
            <input
              type="text"
              required
              placeholder="VD: GPS, CAM_360"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Tên tiện nghi *
            </label>
            <input
              type="text"
              required
              placeholder="VD: Định vị GPS"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Icon
            </label>
            <input
              type="text"
              placeholder="VD: map-pin"
              value={form.icon || ""}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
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
              <th className="px-4 py-3">Mã</th>
              <th className="px-4 py-3">Tên tiện nghi</th>
              <th className="px-4 py-3">Icon</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : features.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  Chưa có tiện nghi nào.
                </td>
              </tr>
            ) : (
              features.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 text-slate-500">{item.id}</td>
                  <td className="px-4 py-3 font-mono font-medium text-slate-900">
                    {item.code}
                  </td>
                  <td className="px-4 py-3">{item.name}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {item.icon || "—"}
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

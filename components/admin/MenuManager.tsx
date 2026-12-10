"use client";

import React, { useState } from "react";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  createMenuItem,
  deleteMenuItem,
  toggleMenuItemAvailability,
  updateMenuItem,
} from "@/lib/api";
import { CURRENCY_LABEL } from "@/lib/constants";
import { MenuItem, MenuItemInput, Station } from "@/lib/types";
import { ItemVisual } from "@/components/ui/ItemVisual";
import { EmptyState } from "@/components/ui/StateViews";

interface MenuManagerProps {
  items: MenuItem[];
  onRefresh: () => Promise<void>;
}

const IMAGE_PRESETS = ["🌮", "🥖", "🌯", "🥗", "🥬", "🍟", "🍮", "🍋", "🍊", "☕", "🫖", "🍽️"];

const EMPTY_FORM: MenuItemInput = {
  name: "",
  description: "",
  price: 20,
  category: "الأطباق الرئيسية",
  station: "kitchen",
  image: "🍽️",
  available: true,
};

export function MenuManager({ items, onRefresh }: MenuManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MenuItemInput>(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openAddForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setShowForm(true);
  }

  function openEditForm(item: MenuItem) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      description: item.description,
      price: item.price,
      category: item.category,
      station: item.station,
      image: item.image,
      available: item.available,
    });
    setError(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError("الرجاء إدخال اسم الصنف");
      return;
    }
    if (form.price <= 0 || Number.isNaN(form.price)) {
      setError("الرجاء إدخال سعر صحيح أكبر من صفر");
      return;
    }
    if (!form.category.trim()) {
      setError("الرجاء إدخال التصنيف");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload: MenuItemInput = {
        ...form,
        name: form.name.trim(),
        description: form.description.trim() || "صنف محضّر طازجاً في مطعمنا",
        category: form.category.trim(),
        image: form.image.trim() || "🍽️",
      };
      if (editingId) {
        await updateMenuItem(editingId, payload);
      } else {
        await createMenuItem(payload);
      }
      await onRefresh();
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر حفظ الصنف");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(id: string) {
    setBusyId(id);
    try {
      await toggleMenuItemAvailability(id);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      await deleteMenuItem(id);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-brand-dark">إدارة المنيو</h2>
          <p className="text-xs text-brand-sage">
            أضف أو عدّل الأصناف وتحكم بتوفرها لحظياً في شاشة الزبون والبوت.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="btn-luxury inline-flex min-h-[44px] items-center gap-2 rounded-box px-4 py-2.5 text-sm font-bold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          إضافة صنف جديد
        </button>
      </div>

      {/* Add / Edit Form */}
      {showForm ? (
        <form
          onSubmit={handleSave}
          className="rounded-card border border-brand-light bg-brand-surface p-5 shadow-card"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-brand-dark">
              {editingId ? "تعديل صنف" : "إضافة صنف جديد"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="إغلاق النموذج"
              className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="item-name"
                className="block text-xs font-bold text-brand-dark"
              >
                اسم الصنف *
              </label>
              <input
                id="item-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="مثلاً: فاهيتا دجاج"
                className="mt-1.5 min-h-[44px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-sm text-brand-dark focus:border-brand-dark focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="item-price"
                className="block text-xs font-bold text-brand-dark"
              >
                السعر ({CURRENCY_LABEL}) *
              </label>
              <input
                id="item-price"
                type="number"
                min={1}
                step="0.5"
                value={form.price}
                onChange={(e) =>
                  setForm({ ...form, price: Number(e.target.value) })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-sm text-brand-dark focus:border-brand-dark focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="item-category"
                className="block text-xs font-bold text-brand-dark"
              >
                التصنيف *
              </label>
              <input
                id="item-category"
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="الأطباق الرئيسية / مشروبات باردة"
                className="mt-1.5 min-h-[44px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-sm text-brand-dark focus:border-brand-dark focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="item-station"
                className="block text-xs font-bold text-brand-dark"
              >
                المحطة *
              </label>
              <select
                id="item-station"
                value={form.station}
                onChange={(e) =>
                  setForm({ ...form, station: e.target.value as Station })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-sm text-brand-dark focus:border-brand-dark focus:outline-none"
              >
                <option value="kitchen">المطبخ (kitchen)</option>
                <option value="bar">البار (bar)</option>
                <option value="shisha">الأراجيل (shisha)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="item-description"
                className="block text-xs font-bold text-brand-dark"
              >
                الوصف
              </label>
              <input
                id="item-description"
                type="text"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="وصف مختصر يظهر للزبون"
                className="mt-1.5 min-h-[44px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-sm text-brand-dark focus:border-brand-dark focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="item-image"
                className="block text-xs font-bold text-brand-dark"
              >
                الصورة (رابط صورة أو رمز إيموجي)
              </label>
              <input
                id="item-image"
                type="text"
                value={form.image}
                onChange={(e) => setForm({ ...form, image: e.target.value })}
                placeholder="رابط https://... أو رمز 🍽️"
                className="mt-1.5 min-h-[44px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-sm text-brand-dark focus:border-brand-dark focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {IMAGE_PRESETS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setForm({ ...form, image: emoji })}
                    className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box border text-lg ${
                      form.image === emoji
                        ? "border-brand-dark bg-brand-light-soft"
                        : "border-brand-border bg-brand-cream"
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-bold text-brand-dark">
                <input
                  type="checkbox"
                  checked={form.available}
                  onChange={(e) =>
                    setForm({ ...form, available: e.target.checked })
                  }
                  className="h-5 w-5 accent-brand-dark"
                />
                متوفر حالياً للطلب
              </label>
            </div>
          </div>

          {error ? (
            <p role="alert" className="mt-3 text-xs font-bold text-red-700">
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="btn-luxury inline-flex min-h-[46px] items-center justify-center gap-2 rounded-box px-6 py-2.5 text-sm font-bold disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {editingId ? "حفظ التعديلات" : "إضافة للمنيو"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-luxury inline-flex min-h-[46px] items-center justify-center rounded-box px-5 py-2.5 text-sm font-bold"
            >
              إلغاء
            </button>
          </div>
        </form>
      ) : null}

      {/* Menu List */}
      {items.length === 0 ? (
        <EmptyState
          title="المنيو فارغ حالياً"
          description="أضف أول صنف لتبدأ بعرض قائمة الطعام للزبائن."
          action={
            <button
              type="button"
              onClick={openAddForm}
              className="btn-luxury min-h-[44px] rounded-box px-5 py-2.5 text-sm font-bold"
            >
              إضافة صنف
            </button>
          }
        />
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-card border border-brand-border bg-brand-surface p-4 shadow-card"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <ItemVisual image={item.image} alt={item.name} size="md" />
                    <div>
                      <h3 className="text-sm font-bold text-brand-dark">
                        {item.name}
                      </h3>
                      <p className="text-xs text-brand-sage">
                        {item.category} ·{" "}
                        {item.station === "kitchen"
                          ? "المطبخ"
                          : item.station === "bar"
                            ? "البار"
                            : "الأراجيل"}
                      </p>
                      <p className="mt-1 text-sm font-bold text-brand-dark">
                        {item.price} {CURRENCY_LABEL}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand-border/60 pt-3">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleToggle(item.id)}
                    className={`min-h-[44px] rounded-pill px-3.5 py-2 text-xs font-bold transition ${
                      item.available
                        ? "bg-brand-light-soft text-brand-dark"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {item.available ? "متوفر ✓" : "غير متوفر"}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      className="btn-luxury inline-flex min-h-[44px] items-center gap-1 rounded-box px-3 py-2 text-xs font-bold"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      تعديل
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleDelete(item.id)}
                      aria-label={`حذف ${item.name}`}
                      className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-card border border-brand-border bg-brand-surface shadow-card md:block">
            <table className="w-full border-collapse text-right text-sm">
              <thead className="border-b border-brand-border bg-brand-muted/70 text-xs text-brand-sage">
                <tr>
                  <th className="px-4 py-3 font-bold">الصنف</th>
                  <th className="px-4 py-3 font-bold">التصنيف</th>
                  <th className="px-4 py-3 font-bold">المحطة</th>
                  <th className="px-4 py-3 font-bold">السعر</th>
                  <th className="px-4 py-3 font-bold">الحالة</th>
                  <th className="px-4 py-3 font-bold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/70">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-brand-cream/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ItemVisual image={item.image} alt={item.name} size="sm" />
                        <div>
                          <p className="font-bold text-brand-dark">{item.name}</p>
                          <p className="line-clamp-1 max-w-xs text-xs text-brand-sage">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-brand-dark">
                      {item.category}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-pill bg-brand-muted px-3 py-1 text-xs font-bold text-brand-dark">
                        {item.station === "kitchen"
                          ? "المطبخ"
                          : item.station === "bar"
                            ? "البار"
                            : "الأراجيل"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-brand-dark">
                      {item.price} {CURRENCY_LABEL}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleToggle(item.id)}
                        className={`min-h-[44px] rounded-pill px-3.5 py-1.5 text-xs font-bold transition ${
                          item.available
                            ? "bg-brand-light-soft text-brand-dark hover:bg-brand-light/40"
                            : "bg-red-100 text-red-800 hover:bg-red-200"
                        }`}
                      >
                        {item.available ? "متوفر ✓" : "غير متوفر"}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          className="btn-luxury inline-flex min-h-[44px] items-center gap-1 rounded-box px-3 py-1.5 text-xs font-bold"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          تعديل
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleDelete(item.id)}
                          aria-label={`حذف ${item.name}`}
                          className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

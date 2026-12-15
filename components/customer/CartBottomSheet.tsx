"use client";

import React from "react";
import { Loader2, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { CURRENCY_LABEL, RESTAURANT_FULL_NAME } from "@/lib/constants";
import { OrderItem } from "@/lib/types";
import { BaronCorners, BaronEmblem } from "@/components/ui/BrandTitle";
import { EmptyState } from "@/components/ui/StateViews";

interface CartBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  items: OrderItem[];
  orderNotes: string;
  onOrderNotesChange: (notes: string) => void;
  onUpdateQuantity: (index: number, delta: number) => void;
  onUpdateItemNotes: (index: number, notes: string) => void;
  onRemoveItem: (index: number) => void;
  onConfirm: () => void;
  isSubmitting: boolean;
  error: string | null;
}

export function CartBottomSheet({
  isOpen,
  onClose,
  items,
  orderNotes,
  onOrderNotesChange,
  onUpdateQuantity,
  onUpdateItemNotes,
  onRemoveItem,
  onConfirm,
  isSubmitting,
  error,
}: CartBottomSheetProps) {
  if (!isOpen) return null;

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-[3px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="سلة الطلب"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-[24px] border-2 border-[#c8a055]/85 bg-[#15110c] text-[#faf3e6] shadow-[0_24px_70px_rgba(0,0,0,0.55)]">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-50"
          style={{ backgroundImage: "url('/brand/bg-terrace.jpg')" }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#16110c]/70 via-[#14100b]/78 to-[#100c08]/88"
          aria-hidden="true"
        />
        <BaronCorners gold />

        <div className="relative z-10 mx-auto mt-3 h-1 w-12 rounded-full bg-[#c8a055]/60" />

        <div className="relative z-10 flex items-center justify-between border-b border-[#c8a055]/40 px-5 py-4">
          <div className="flex items-center gap-3">
            <BaronEmblem className="h-10 w-10" />
            <div>
              <p className="luxury-italic text-xs font-bold text-[#e6c378]">
                <span className="ml-1 not-italic">✦</span>
                {RESTAURANT_FULL_NAME}
              </p>
              <h2 className="mt-0.5 flex items-center gap-2 text-base font-bold text-[#faf3e6]">
                <ShoppingBag className="h-4 w-4 text-[#e6c378]" aria-hidden="true" />
                مراجعة طلبكم
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative z-10 min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {items.length === 0 ? (
            <div className="rounded-[20px] border border-[#b9934c]/60 bg-brand-cream/95 text-brand-dark shadow-soft">
              <EmptyState
                title="سلة الطلب فارغة حالياً"
                description="تفضلوا بالتحدث مع النادل الخاص أو تصفّح المنيو لاختيار ما تشتهون."
                icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
                action={
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-luxury min-h-[44px] rounded-box px-5 py-2.5 text-sm font-bold"
                  >
                    العودة للمحادثة
                  </button>
                }
              />
            </div>
          ) : (
            <>
              {items.map((item, idx) => (
                <div
                  key={`${item.menuItemId}-${idx}`}
                  className="rounded-card border border-[#b9934c]/55 bg-brand-surface/95 p-4 text-brand-dark shadow-soft"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-brand-dark">
                        {item.name}
                      </h3>
                      <p className="mt-1 text-xs text-brand-sage">
                        {item.price} {CURRENCY_LABEL} × {item.quantity} ={" "}
                        <strong className="text-[#8c6c2f]">
                          {item.price * item.quantity} {CURRENCY_LABEL}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(idx)}
                      aria-label={`حذف ${item.name}`}
                      className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(idx, -1)}
                        aria-label={`إنقاص كمية ${item.name}`}
                        className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="min-w-[28px] text-center text-sm font-bold text-brand-dark">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(idx, 1)}
                        aria-label={`زيادة كمية ${item.name}`}
                        className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="min-w-[180px] flex-1">
                      <label htmlFor={`note-${idx}`} className="sr-only">
                        ملاحظات {item.name}
                      </label>
                      <input
                        id={`note-${idx}`}
                        type="text"
                        value={item.notes ?? ""}
                        onChange={(e) => onUpdateItemNotes(idx, e.target.value)}
                        placeholder="توصية خاصة (مثلاً: بدون بصل)"
                        className="min-h-[44px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-sm text-brand-dark placeholder:text-brand-sage/80 focus:border-brand-gold focus:outline-none sm:text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="rounded-card border border-[#b9934c]/55 bg-brand-surface/95 p-4 text-brand-dark shadow-soft">
                <label
                  htmlFor="order-general-notes"
                  className="block text-xs font-bold text-brand-dark"
                >
                  توصيات عامة للمائدة (اختياري)
                </label>
                <textarea
                  id="order-general-notes"
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => onOrderNotesChange(e.target.value)}
                  placeholder="مثلاً: تقديم المشروبات قبل الأطباق الرئيسية أو صوص إضافي"
                  className="mt-2 w-full rounded-box border border-brand-border bg-brand-cream/70 p-2.5 text-sm text-brand-dark placeholder:text-brand-sage/80 focus:border-brand-gold focus:outline-none sm:text-xs"
                />
              </div>
            </>
          )}
        </div>

        {items.length > 0 ? (
          <div className="relative z-10 border-t border-[#c8a055]/45 bg-[#120e09]/95 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-4">
            {error ? (
              <p
                role="alert"
                className="mb-3 rounded-box bg-red-50 px-3 py-2 text-xs font-bold text-red-800"
              >
                {error}
              </p>
            ) : null}
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="font-medium text-[#e5d8c0]">الإجمالي المستحق</span>
              <span className="text-lg font-bold text-[#e6c378]">
                {total} {CURRENCY_LABEL}
              </span>
            </div>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onConfirm}
              className="btn-luxury inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-card px-5 py-3 text-sm font-bold shadow-card disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  جاري إرسال طلبكم للكابتن...
                </>
              ) : (
                "إرسال الطلب للكابتن للموافقة ✓"
              )}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { Minus, Plus } from "lucide-react";
import { CURRENCY_LABEL } from "@/lib/constants";
import { MenuItem } from "@/lib/types";
import { ItemVisual } from "@/components/ui/ItemVisual";

interface MenuItemCardProps {
  item: MenuItem;
  onAdd: (item: MenuItem) => void;
  onDecrease?: (item: MenuItem) => void;
  quantityInCart?: number;
  compact?: boolean;
  variant?: "card" | "printed";
}

function cleanMenuDescription(desc: string): string {
  const trimmed = desc.trim();
  if (!trimmed || trimmed.startsWith("اسأل المطعم")) return "";
  return trimmed;
}

export function MenuItemCard({
  item,
  onAdd,
  onDecrease,
  quantityInCart = 0,
  compact = false,
  variant = "card",
}: MenuItemCardProps) {
  const canOrder = item.available && !item.needsPriceCheck;

  function renderOrderControls(darkBg = false) {
    if (!canOrder) {
      return (
        <span
          className={`inline-flex min-h-[48px] min-w-[84px] shrink-0 items-center justify-center rounded-[14px] border px-3 text-xs font-bold ${
            darkBg
              ? "border-[#c8a055]/30 bg-black/40 text-[#9c8e78]"
              : "border-brand-border bg-brand-muted text-brand-sage"
          }`}
        >
          {!item.available ? "غير متوفر" : "اسأل الكابتن"}
        </span>
      );
    }

    if (quantityInCart > 0) {
      return (
        <div
          className={`flex shrink-0 items-center gap-1.5 rounded-[14px] border p-1 ${
            darkBg
              ? "border-[#c8a055]/60 bg-[#1f1912]"
              : "border-[#b9934c]/55 bg-brand-cream"
          }`}
        >
          {onDecrease ? (
            <button
              type="button"
              onClick={() => onDecrease(item)}
              aria-label={`إنقاص كمية ${item.name}`}
              className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px]"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
          <span
            aria-label={`الكمية في السلة ${quantityInCart}`}
            className={`min-w-[26px] text-center text-base font-bold ${
              darkBg ? "text-[#f2d48e]" : "text-brand-dark"
            }`}
          >
            {quantityInCart}
          </span>
          <button
            type="button"
            data-active={!onDecrease}
            onClick={() => onAdd(item)}
            aria-label={`زيادة كمية ${item.name}`}
            className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onAdd(item)}
        className="btn-luxury inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-[14px] px-4 py-2 text-sm font-bold"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>أضف للسلة</span>
      </button>
    );
  }

  if (variant === "printed") {
    const desc = cleanMenuDescription(item.description);

    return (
      <article
        className={`flex items-center justify-between gap-3 border-b border-[#c8a055]/25 py-3 last:border-b-0 ${
          !item.available ? "opacity-55" : ""
        }`}
      >
        <div className="min-w-0 flex-1">
          {/* Printed Baron Palace Menu Line: Arabic Name + English Name ─── Gold Price */}
          <div className="flex items-baseline gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h3 className="text-sm font-bold text-[#faf3e6] sm:text-[15px]">
                {item.name}
              </h3>
              {item.nameEn ? (
                <span
                  dir="ltr"
                  className="luxury-italic text-xs font-medium text-[#dfd2b8]"
                >
                  {item.nameEn}
                </span>
              ) : null}
              {!item.available ? (
                <span className="rounded-pill bg-red-900/70 px-2 py-0.5 text-[10px] font-bold text-red-100">
                  غير متوفر
                </span>
              ) : null}
            </div>

            <span className="h-[1px] min-w-[16px] flex-1 bg-[#c8a055]/50" />

            <span className="shrink-0 text-sm font-bold text-[#e6c378] sm:text-base">
              {item.needsPriceCheck ? "حسب الطلب" : item.price}
            </span>
          </div>

          {desc ? (
            <p className="mt-1 text-xs leading-relaxed text-[#c6b9a3]">
              {desc}
            </p>
          ) : null}
        </div>

        {renderOrderControls(true)}
      </article>
    );
  }

  return (
    <article
      className={`chat-msg-enter flex flex-wrap items-center justify-between gap-3 rounded-[20px] border p-3.5 transition sm:flex-nowrap ${
        item.available
          ? "border-[#e4dac5] bg-white shadow-[0_4px_16px_rgba(20,16,10,0.05)] hover:border-[#b9934c]"
          : "border-brand-border bg-brand-muted/80 opacity-70"
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <ItemVisual
          image={item.image}
          alt={item.name}
          size={
            item.image.startsWith("/") || item.image.startsWith("http")
              ? compact
                ? "md"
                : "lg"
              : compact
                ? "sm"
                : "md"
          }
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-base font-bold leading-snug text-brand-dark">
              {item.name}
            </h3>
            {item.popular ? (
              <span className="rounded-pill border border-[#b9934c]/45 bg-brand-gold-soft px-2.5 py-0.5 text-[11px] font-bold text-[#7c5c20]">
                الأكثر طلباً
              </span>
            ) : null}
            {!item.available ? (
              <span className="rounded-pill bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-900">
                غير متوفر حالياً
              </span>
            ) : null}
          </div>

          {cleanMenuDescription(item.description) ? (
            <p
              className={`mt-1 text-sm leading-relaxed text-brand-sage ${
                compact ? "line-clamp-1" : "line-clamp-2"
              }`}
            >
              {cleanMenuDescription(item.description)}
            </p>
          ) : null}

          <div className="mt-2 flex items-center gap-2">
            <span className="rounded-pill bg-brand-gold-soft px-3 py-0.5 text-sm font-bold text-brand-dark">
              {item.needsPriceCheck
                ? "السعر يُؤكّد مع المطعم"
                : `${item.price} ${CURRENCY_LABEL}`}
            </span>
          </div>
        </div>
      </div>

      {renderOrderControls(false)}
    </article>
  );
}

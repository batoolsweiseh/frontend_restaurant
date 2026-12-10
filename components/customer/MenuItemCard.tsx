"use client";

import React from "react";
import { Check, Plus } from "lucide-react";
import { CURRENCY_LABEL } from "@/lib/constants";
import { MenuItem } from "@/lib/types";
import { ItemVisual } from "@/components/ui/ItemVisual";

interface MenuItemCardProps {
  item: MenuItem;
  onAdd: (item: MenuItem) => void;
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
  quantityInCart = 0,
  compact = false,
  variant = "card",
}: MenuItemCardProps) {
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

        <button
          type="button"
          disabled={!item.available || item.needsPriceCheck}
          aria-disabled={!item.available || item.needsPriceCheck}
          data-active={
            item.available && !item.needsPriceCheck && quantityInCart > 0
          }
          onClick={() => onAdd(item)}
          className={`inline-flex min-h-[44px] min-w-[74px] shrink-0 items-center justify-center gap-1 rounded-[12px] px-3.5 py-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e6c378] ${
            item.available && !item.needsPriceCheck
              ? "btn-luxury"
              : "cursor-not-allowed border border-[#c8a055]/30 bg-black/40 text-[#9c8e78]"
          }`}
        >
          {!item.available ? (
            "غير متوفر"
          ) : item.needsPriceCheck ? (
            "استفسر"
          ) : quantityInCart > 0 ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>أضف ({quantityInCart})</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>أضف</span>
            </>
          )}
        </button>
      </article>
    );
  }

  return (
    <article
      className={`flex items-center justify-between gap-3 rounded-[16px] border px-4 py-3.5 transition ${
        item.available
          ? "border-[#b9934c]/45 bg-brand-surface shadow-card hover:border-brand-dark/50"
          : "border-brand-border bg-brand-muted/70 opacity-70"
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <ItemVisual
          image={item.image}
          alt={item.name}
          size={compact ? "sm" : "md"}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h3 className="text-sm font-bold text-brand-dark">{item.name}</h3>
            {item.nameEn ? (
              <span
                dir="ltr"
                className="luxury-italic text-[11px] font-medium text-brand-sage"
              >
                {item.nameEn}
              </span>
            ) : null}
            {!item.available ? (
              <span className="rounded-pill bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-900">
                غير متوفر حالياً
              </span>
            ) : null}
          </div>

          {!compact && cleanMenuDescription(item.description) ? (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-brand-sage">
              {cleanMenuDescription(item.description)}
            </p>
          ) : null}

          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-xs font-bold text-brand-dark">
              {item.needsPriceCheck
                ? "السعر يُؤكّد مع المطعم"
                : `${item.price} ${CURRENCY_LABEL}`}
            </span>
            <span className="h-[1px] flex-1 bg-[#b9934c]/30" />
          </div>
        </div>
      </div>

      <button
        type="button"
        disabled={!item.available || item.needsPriceCheck}
        aria-disabled={!item.available || item.needsPriceCheck}
        data-active={item.available && !item.needsPriceCheck && quantityInCart > 0}
        onClick={() => onAdd(item)}
        className={`inline-flex min-h-[44px] min-w-[78px] shrink-0 items-center justify-center gap-1.5 rounded-[12px] px-4 py-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-dark ${
          item.available && !item.needsPriceCheck
            ? "btn-luxury"
            : "cursor-not-allowed border border-brand-border bg-brand-muted text-brand-sage"
        }`}
      >
        {!item.available ? (
          "غير متوفر"
        ) : item.needsPriceCheck ? (
          "استفسر"
        ) : quantityInCart > 0 ? (
          <>
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>أضف ({quantityInCart})</span>
          </>
        ) : (
          <>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>أضف</span>
          </>
        )}
      </button>
    </article>
  );
}

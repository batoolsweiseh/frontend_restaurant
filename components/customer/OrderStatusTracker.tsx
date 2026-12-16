"use client";

import React from "react";
import { Check, ChefHat, Clock, MessageSquarePlus, Sparkles } from "lucide-react";
import { CURRENCY_LABEL, RESTAURANT_NAME } from "@/lib/constants";
import { Feedback, Order, OrderStatus } from "@/lib/types";
import { FeedbackCard } from "./FeedbackCard";

interface OrderStatusTrackerProps {
  order: Order;
  feedback: Feedback | null;
  onFeedbackSubmitted: (feedback: Feedback) => void;
  onBackToChat: () => void;
}

const STEPS: {
  key: OrderStatus;
  label: string;
  description: string;
}[] = [
  {
    key: "new",
    label: "استلمنا طلبك",
    description: "استلمنا طلبكم الكريم وتم تثبيته لطاولتكم",
  },
  {
    key: "preparing",
    label: "قيد التحضير",
    description: "شيفات قصر البارون بحضروا طلبكم الآن طازجاً وبكل عناية",
  },
  {
    key: "ready",
    label: "جاهز",
    description: "طلبكم جاهز الآن وفي طريقه إلى مائدتكم — صحتين وعافية، ويسعدنا دائماً وجودكم معنا!",
  },
];

const STATUS_INDEX: Record<OrderStatus, number> = {
  new: 0,
  preparing: 1,
  ready: 2,
};

export function OrderStatusTracker({
  order,
  feedback,
  onFeedbackSubmitted,
  onBackToChat,
}: OrderStatusTrackerProps) {
  const currentIndex = STATUS_INDEX[order.status];

  return (
    <div className="space-y-4">
      <section
        aria-live="polite"
        aria-label="حالة الطلب الحالية"
        className="rounded-[20px] border border-[#b9934c]/40 bg-brand-surface p-5 shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border/70 pb-3.5">
          <div>
            <span className="luxury-italic text-xs font-bold text-brand-dark">
              <span className="ml-1 not-italic text-brand-gold">✦</span>
              {RESTAURANT_NAME} <span dir="ltr">Baron Palace</span> · طاولة {order.tableCode}
            </span>
            <h2 className="mt-0.5 text-lg font-bold text-brand-dark">
              طلب رقم #{order.orderNumber}
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-pill px-3.5 py-1.5 text-xs font-bold ${
              order.status === "ready"
                ? "border border-[#b9934c]/40 bg-brand-gold-soft text-brand-dark"
                : order.status === "preparing"
                  ? "bg-amber-100 text-amber-950"
                  : "bg-brand-light-soft text-brand-dark"
            }`}
          >
            {order.status === "ready" ? (
              <Sparkles className="h-3.5 w-3.5 text-[#8c6c2f]" aria-hidden="true" />
            ) : order.status === "preparing" ? (
              <ChefHat className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {order.approvalStatus === "pending"
              ? "بانتظار الكابتن"
              : STEPS[currentIndex].label}
          </span>
        </div>

        {/* Luxury 3-step timeline */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          {STEPS.map((step, index) => {
            const isDone =
              order.approvalStatus !== "pending" &&
              (index < currentIndex || order.status === "ready");
            const isCurrent =
              order.approvalStatus !== "pending" && index === currentIndex;
            return (
              <div key={step.key} className="text-center">
                <div
                  className={`h-1.5 w-full rounded-full transition ${
                    isCurrent
                      ? "bg-brand-dark"
                      : isDone
                        ? "bg-brand-gold"
                        : "bg-brand-border"
                  }`}
                />
                <p
                  className={`mt-2 flex items-center justify-center gap-1 text-xs sm:text-sm ${
                    isCurrent || isDone
                      ? "font-bold text-brand-dark"
                      : "text-brand-sage"
                  }`}
                >
                  {isDone ? (
                    <Check className="h-4 w-4 text-[#8c6c2f]" aria-hidden="true" />
                  ) : null}
                  {step.label}
                </p>
              </div>
            );
          })}
        </div>

        <p className="mt-4 rounded-[14px] border border-[#b9934c]/30 bg-brand-gold-soft/50 px-4 py-3 text-center text-sm font-medium leading-relaxed text-brand-dark">
          {order.approvalStatus === "pending"
            ? "وصل طلبكم للكابتن للمراجعة، وفور موافقته سيبدأ المطبخ والبار بالتحضير مباشرة"
            : STEPS[currentIndex].description}
        </p>

        {/* Order items */}
        <div className="mt-4 border-t border-brand-border/70 pt-3.5">
          <ul className="space-y-3">
            {order.items.map((item, idx) => (
              <li
                key={`${item.menuItemId}-${idx}`}
                className="flex items-start justify-between gap-2 text-base"
              >
                <div>
                  <span className="font-bold text-brand-dark">
                    {item.quantity}× {item.name}
                  </span>
                  {item.notes ? (
                    <span className="mr-1.5 inline-block rounded-pill bg-brand-gold-soft px-2.5 py-0.5 text-xs font-bold text-[#7d5e26]">
                      {item.notes}
                    </span>
                  ) : null}
                </div>
                <span className="shrink-0 text-sm font-bold text-brand-dark">
                  {item.price * item.quantity} {CURRENCY_LABEL}
                </span>
              </li>
            ))}
          </ul>

          {order.notes ? (
            <p className="mt-3 rounded-[10px] bg-brand-muted/80 px-3 py-2.5 text-sm text-brand-dark">
              <strong>توصية المائدة:</strong> {order.notes}
            </p>
          ) : null}

          <div className="mt-4 flex items-center justify-between border-t border-brand-border/70 pt-3 text-base font-bold text-brand-dark">
            <span>الإجمالي</span>
            <span className="text-lg text-brand-dark">
              {order.totalPrice} {CURRENCY_LABEL}
            </span>
          </div>
        </div>
      </section>

      {order.status === "ready" ? (
        <FeedbackCard
          orderId={order.id}
          tableCode={order.tableCode}
          existingFeedback={feedback}
          onSubmitted={onFeedbackSubmitted}
        />
      ) : (
        <div className="rounded-[16px] border border-[#b9934c]/35 bg-brand-gold-soft/50 px-4 py-3.5 text-center text-sm font-bold text-brand-dark">
          ⭐ شكراً لاختياركم {RESTAURANT_NAME} — بعد ما يوصلكم الأكل بالسلامة منستنّى تقييمكم اللطيف
        </div>
      )}

      <button
        type="button"
        onClick={onBackToChat}
        className="btn-luxury inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-base font-bold shadow-card"
      >
        <MessageSquarePlus className="h-5 w-5" aria-hidden="true" />
        العودة إلى أبو سليم أو إضافة طلب
      </button>
    </div>
  );
}

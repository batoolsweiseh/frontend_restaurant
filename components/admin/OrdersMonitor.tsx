"use client";

import React, { useMemo, useState } from "react";
import { ChefHat, ClipboardList, Coffee, Flame, Loader2 } from "lucide-react";
import { updateOrderStatus } from "@/lib/api";
import { CURRENCY_LABEL } from "@/lib/constants";
import { Order, OrderStatus } from "@/lib/types";
import { EmptyState } from "@/components/ui/StateViews";

interface OrdersMonitorProps {
  orders: Order[];
  onRefresh: () => Promise<void>;
}

const STATUS_BADGE: Record<OrderStatus, { label: string; cls: string }> = {
  new: { label: "جديد", cls: "bg-brand-dark text-brand-surface" },
  preparing: { label: "قيد التحضير", cls: "bg-amber-200 text-amber-950" },
  ready: { label: "جاهز", cls: "bg-brand-light-soft text-brand-dark" },
};

export function OrdersMonitor({ orders, onRefresh }: OrdersMonitorProps) {
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === "all") return orders;
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    setBusyId(orderId);
    try {
      await updateOrderStatus(orderId, status);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-brand-dark">
            جميع طلبات الزبائن (المطبخ + البار)
          </h2>
          <p className="text-xs text-[#73816d]">
            متابعة شاملة لكل الطاولات وحالة تجهيز كل محطة لحظياً.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `الكل (${orders.length})` },
              {
                id: "new",
                label: `جديد (${orders.filter((o) => o.status === "new").length})`,
              },
              {
                id: "preparing",
                label: `قيد التحضير (${
                  orders.filter((o) => o.status === "preparing").length
                })`,
              },
              {
                id: "ready",
                label: `جاهز (${orders.filter((o) => o.status === "ready").length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              data-active={filter === item.id}
              onClick={() => setFilter(item.id)}
              className="btn-luxury min-h-[44px] rounded-pill px-3.5 py-2 text-xs font-bold"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="لا توجد طلبات مطابقة حالياً"
          description="أي طلب يرسله الزبون من طاولته سيظهر هنا فوراً."
          icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((order) => {
            const kitchenItems = order.items.filter(
              (i) => i.station === "kitchen"
            );
            const barItems = order.items.filter((i) => i.station === "bar");
            const shishaItems = order.items.filter(
              (i) => i.station === "shisha"
            );
            const badge = STATUS_BADGE[order.status];
            const isBusy = busyId === order.id;

            return (
              <article
                key={order.id}
                className="flex flex-col justify-between rounded-card border border-brand-border bg-brand-surface p-5 shadow-card"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border/70 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded-box bg-brand-dark px-3 py-1 text-sm font-bold text-brand-surface">
                        طاولة {order.tableCode}
                      </span>
                      <span className="text-xs font-bold text-[#73816d]">
                        طلب #{order.orderNumber}
                      </span>
                    </div>
                    <span
                      className={`rounded-pill px-3 py-1 text-xs font-bold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {/* Kitchen Section */}
                  {kitchenItems.length > 0 ? (
                    <div className="mt-3 rounded-box border border-brand-border/80 bg-brand-cream/55 p-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-brand-dark">
                        <span className="inline-flex items-center gap-1">
                          <ChefHat className="h-3.5 w-3.5" aria-hidden="true" />
                          المطبخ
                        </span>
                        <span className="text-[#61734f]">
                          {
                            STATUS_BADGE[
                              order.stationStatuses.kitchen ?? order.status
                            ].label
                          }
                        </span>
                      </div>
                      <ul className="space-y-1 text-sm">
                        {kitchenItems.map((it, idx) => (
                          <li key={`${it.menuItemId}-${idx}`}>
                            <span className="font-bold">
                              {it.quantity}× {it.name}
                            </span>
                            {it.notes ? (
                              <span className="mr-2 rounded-pill bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-950">
                                {it.notes}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {/* Bar Section */}
                  {barItems.length > 0 ? (
                    <div className="mt-2.5 rounded-box border border-brand-border/80 bg-brand-cream/55 p-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-brand-dark">
                        <span className="inline-flex items-center gap-1">
                          <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                          البار
                        </span>
                        <span className="text-[#61734f]">
                          {
                            STATUS_BADGE[
                              order.stationStatuses.bar ?? order.status
                            ].label
                          }
                        </span>
                      </div>
                      <ul className="space-y-1 text-sm">
                        {barItems.map((it, idx) => (
                          <li key={`${it.menuItemId}-${idx}`}>
                            <span className="font-bold">
                              {it.quantity}× {it.name}
                            </span>
                            {it.notes ? (
                              <span className="mr-2 rounded-pill bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-950">
                                {it.notes}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {/* Shisha Section */}
                  {shishaItems.length > 0 ? (
                    <div className="mt-2.5 rounded-box border border-brand-border/80 bg-brand-cream/55 p-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-brand-dark">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                          الأراجيل
                        </span>
                        <span className="text-[#61734f]">
                          {
                            STATUS_BADGE[
                              order.stationStatuses.shisha ?? order.status
                            ].label
                          }
                        </span>
                      </div>
                      <ul className="space-y-1 text-sm">
                        {shishaItems.map((it, idx) => (
                          <li key={`${it.menuItemId}-${idx}`}>
                            <span className="font-bold">
                              {it.quantity}× {it.name}
                            </span>
                            {it.notes ? (
                              <span className="mr-2 rounded-pill bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-950">
                                {it.notes}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {order.notes ? (
                    <p className="mt-2.5 rounded-box bg-brand-light-soft/70 px-3 py-2 text-xs font-bold text-brand-dark">
                      ملاحظة عامة: {order.notes}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-brand-border/70 pt-3">
                  <span className="text-sm font-bold text-brand-dark">
                    الإجمالي: {order.totalPrice} {CURRENCY_LABEL}
                  </span>

                  <div className="flex flex-wrap gap-1.5">
                    {order.status !== "preparing" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleStatusChange(order.id, "preparing")
                        }
                        className="btn-luxury min-h-[44px] rounded-box px-3 py-1.5 text-xs font-bold disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "قيد التحضير"
                        )}
                      </button>
                    ) : null}
                    {order.status !== "ready" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleStatusChange(order.id, "ready")
                        }
                        className="btn-luxury min-h-[44px] rounded-box px-3.5 py-1.5 text-xs font-bold disabled:opacity-60"
                      >
                        تجهيز كامل ✓
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

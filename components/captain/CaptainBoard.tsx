"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { approveOrder, getCaptainOrders, subscribeToStoreUpdates } from "@/lib/api";
import { Order } from "@/lib/types";
import { EmptyState, LoadingState } from "@/components/ui/StateViews";

export function CaptainBoard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      const list = await getCaptainOrders();
      setOrders(list);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "تعذر تحميل الطلبات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const list = await getCaptainOrders();
        if (cancelled) return;
        setOrders(list);
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(loadError instanceof Error ? loadError.message : "تعذر تحميل الطلبات");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    const unsubscribe = subscribeToStoreUpdates(() => {
      void loadOrders();
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [loadOrders]);

  async function handleApprove(orderId: string) {
    setApprovingId(orderId);
    setError(null);
    try {
      await approveOrder(orderId);
      await loadOrders();
    } catch (approveError) {
      setError(approveError instanceof Error ? approveError.message : "تعذر اعتماد الطلب");
    } finally {
      setApprovingId(null);
    }
  }

  if (loading) return <LoadingState />;

  return (
    <main className="min-h-screen bg-brand-cream px-4 py-6 text-brand-dark" dir="rtl">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">صفحة الكابتن</h1>
            <p className="mt-1 text-sm text-brand-sage">اعتماد الطلبات قبل إرسالها للمطبخ والبار والأرجيلة</p>
          </div>
          <button type="button" onClick={() => void loadOrders()} className="btn-luxury min-h-[44px] rounded-box px-4">
            <RefreshCw className="ml-2 inline h-4 w-4" />تحديث
          </button>
        </div>
        {error ? <p role="alert" className="mt-4 rounded-box bg-red-100 p-3 text-sm font-bold text-red-800">{error}</p> : null}
        {orders.length === 0 ? (
          <div className="mt-6">
            <EmptyState title="لا توجد طلبات تنتظر الاعتماد" description="ستظهر الطلبات المرسلة من الزبائن هنا." />
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {orders.map((order) => (
              <article key={order.id} className="rounded-card border border-brand-gold/50 bg-brand-surface p-5 shadow-card">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-lg font-bold">طلب #{order.orderNumber}</h2>
                    <p className="mt-1 text-sm text-brand-sage">طاولة {order.tableCode}</p>
                  </div>
                  <strong>{order.totalPrice} ش</strong>
                </div>
                <ul className="mt-4 space-y-2 border-y border-brand-border py-3">
                  {order.items.map((item, index) => (
                    <li key={`${item.menuItemId}-${index}`} className="flex justify-between gap-3 text-sm">
                      <span>{item.quantity} × {item.name}</span>
                      <span className="text-brand-sage">{item.station === "kitchen" ? "المطبخ" : item.station === "bar" ? "البار" : "الأرجيلة"}</span>
                    </li>
                  ))}
                </ul>
                {order.notes ? <p className="mt-3 rounded-box bg-brand-cream p-3 text-sm">{order.notes}</p> : null}
                <button
                  type="button"
                  disabled={approvingId === order.id}
                  onClick={() => void handleApprove(order.id)}
                  className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-box bg-brand-dark px-4 font-bold text-white disabled:opacity-60"
                >
                  {approvingId === order.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
                  اعتماد وإرسال إلى المحطات
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

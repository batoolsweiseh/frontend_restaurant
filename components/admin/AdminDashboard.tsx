"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  ChefHat,
  ClipboardList,
  Coffee,
  Flame,
  LayoutDashboard,
  QrCode,
  Utensils,
} from "lucide-react";
import {
  getAdminSummary,
  getMenu,
  getOrders,
  getTables,
  subscribeToStoreUpdates,
} from "@/lib/api";
import { AdminSummary, MenuItem, Order, TableInfo } from "@/lib/types";
import { BrandTitle } from "@/components/ui/BrandTitle";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { AdminSummaryCards } from "./AdminSummaryCards";
import { MenuManager } from "./MenuManager";
import { OrdersMonitor } from "./OrdersMonitor";
import { TablesQrManager } from "./TablesQrManager";

type AdminTab = "orders" | "menu" | "tables" | "summary";

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<AdminTab>("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [menuEditTarget, setMenuEditTarget] = useState<MenuItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [ordersData, menuData, tablesData, summaryData] = await Promise.all([
        getOrders(),
        getMenu(),
        getTables(),
        getAdminSummary(),
      ]);
      setOrders(ordersData);
      setMenu(menuData);
      setTables(tablesData);
      setSummary(summaryData);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذّر تحميل بيانات لوحة التحكم"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [ordersData, menuData, tablesData, summaryData] = await Promise.all([
          getOrders(),
          getMenu(),
          getTables(),
          getAdminSummary(),
        ]);
        if (cancelled) return;
        setOrders(ordersData);
        setMenu(menuData);
        setTables(tablesData);
        setSummary(summaryData);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "تعذّر تحميل بيانات لوحة التحكم"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToStoreUpdates(() => {
      void loadAll();
    });
    const timer = window.setInterval(() => {
      void loadAll();
    }, 2000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [loadAll]);

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "orders", label: `الطلبات الحية (${orders.length})`, icon: ClipboardList },
    { id: "menu", label: `إدارة المنيو (${menu.length})`, icon: Utensils },
    { id: "tables", label: `الطاولات و QR (${tables.length})`, icon: QrCode },
    {
      id: "summary",
      label:
        summary && summary.unresolvedIssueCount > 0
          ? `التقارير والتقييمات (${summary.unresolvedIssueCount} بلاغ)`
          : "التقارير والتقييمات",
      icon: BarChart3,
    },
  ];

  return (
    <div className="min-h-screen bg-brand-cream">
      <header className="no-print sticky top-0 z-20 border-b border-[#b9934c]/45 bg-brand-surface px-4 py-3.5 text-brand-dark shadow-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-box border border-[#b9934c]/50 bg-brand-gold-soft text-brand-dark">
              <LayoutDashboard className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <BrandTitle />
                <span className="rounded-pill border border-[#b9934c]/55 bg-brand-gold-soft px-3 py-0.5 text-xs font-bold text-brand-dark">
                  لوحة الإدارة
                </span>
              </div>
              <p className="text-xs text-brand-sage">
                متابعة الطلبات، المنيو، الطاولات، والتقييمات
              </p>
            </div>
          </div>

          <nav aria-label="روابط الشاشات" className="flex flex-wrap gap-2">
            <Link
              href="/captain"
              className="btn-luxury inline-flex min-h-[44px] items-center gap-1.5 rounded-box px-3.5 py-2 text-xs font-bold"
            >
              صفحة الكابتن
            </Link>
            <Link
              href="/kitchen"
              className="btn-luxury inline-flex min-h-[44px] items-center gap-1.5 rounded-box px-3.5 py-2 text-xs font-bold"
            >
              <ChefHat className="h-4 w-4" aria-hidden="true" />
              المطبخ
            </Link>
            <Link
              href="/bar"
              className="btn-luxury inline-flex min-h-[44px] items-center gap-1.5 rounded-box px-3.5 py-2 text-xs font-bold"
            >
              <Coffee className="h-4 w-4" aria-hidden="true" />
              البار
            </Link>
            <Link
              href="/shisha"
              className="btn-luxury inline-flex min-h-[44px] items-center gap-1.5 rounded-box px-3.5 py-2 text-xs font-bold"
            >
              <Flame className="h-4 w-4" aria-hidden="true" />
              الأرجيلة والفحم
            </Link>
            <Link
              href="/t/1"
              className="btn-luxury inline-flex min-h-[44px] items-center rounded-box px-3.5 py-2 text-xs font-bold"
            >
              تجربة الزبون (طاولة 1)
            </Link>
          </nav>
        </div>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="أقسام الإدارة"
          className="no-scrollbar mx-auto mt-3 flex max-w-6xl gap-2 overflow-x-auto pb-1"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-active={active}
                onClick={() => setActiveTab(tab.id)}
                className="btn-luxury inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-pill px-4 py-2 text-xs font-bold"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {loading ? (
          <LoadingState message="جاري تحميل لوحة الإدارة..." />
        ) : error ? (
          <ErrorState
            title="حدث خطأ في لوحة الإدارة"
            description={error}
            onRetry={handleRetry}
          />
        ) : (
          <>
            {activeTab === "orders" ? (
              <OrdersMonitor orders={orders} onRefresh={loadAll} />
            ) : null}
            {activeTab === "menu" ? (
              <MenuManager
                key={menuEditTarget ? `menu-${menuEditTarget.id}` : "menu-default"}
                items={menu}
                onRefresh={loadAll}
                initialEditItem={menuEditTarget}
                onClearInitialEdit={() => setMenuEditTarget(null)}
              />
            ) : null}
            {activeTab === "tables" ? (
              <TablesQrManager tables={tables} onRefresh={loadAll} />
            ) : null}
            {activeTab === "summary" && summary ? (
              <AdminSummaryCards
                summary={summary}
                onRefresh={loadAll}
                onEditMenuItemById={(menuItemId) => {
                  const found = menu.find((m) => m.id === menuItemId) ?? null;
                  setMenuEditTarget(found);
                  setActiveTab("menu");
                }}
              />
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}

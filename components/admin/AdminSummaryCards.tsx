"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Flame,
  MessageSquareQuote,
  PauseCircle,
  Pencil,
  Search,
  Star,
  TrendingUp,
} from "lucide-react";
import { toggleFeedbackResolved, toggleMenuItemAvailability } from "@/lib/api";
import { CURRENCY_LABEL } from "@/lib/constants";
import { AdminSummary, Feedback } from "@/lib/types";
import { EmptyState } from "@/components/ui/StateViews";

interface AdminSummaryCardsProps {
  summary: AdminSummary;
  onRefresh?: () => Promise<void> | void;
  onEditMenuItemById?: (menuItemId: string) => void;
}

type ReportFilter = "all" | "issues" | "positive";

function isIssueItem(fb: Feedback): boolean {
  return (
    fb.kind === "report" ||
    (fb.rating > 0 && fb.rating <= 3) ||
    Boolean(fb.tags?.some((t) => t !== "كل إشي ممتاز وراقي"))
  );
}

export function AdminSummaryCards({
  summary,
  onRefresh,
  onEditMenuItemById,
}: AdminSummaryCardsProps) {
  const [filter, setFilter] = useState<ReportFilter>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
  const [topFilter, setTopFilter] = useState<"all" | "أكل" | "مشروبات" | "أخرى">("all");
  const [unorderedCategory, setUnorderedCategory] = useState("الكل");
  const [unorderedSearch, setUnorderedSearch] = useState("");

  const filteredTopItems = useMemo(() => {
    if (topFilter === "all") return summary.topOrderedItems;
    if (topFilter === "أكل") {
      return summary.topOrderedItems.filter((i) => i.itemType === "أكل");
    }
    if (topFilter === "مشروبات") {
      return summary.topOrderedItems.filter((i) => i.itemType === "مشروبات");
    }
    return summary.topOrderedItems.filter(
      (i) => i.itemType === "حلويات" || i.itemType === "أراجيل"
    );
  }, [summary.topOrderedItems, topFilter]);

  const unorderedCategories = useMemo(() => {
    const cats = Array.from(
      new Set(summary.unorderedItems.map((m) => m.category))
    );
    return ["الكل", ...cats];
  }, [summary.unorderedItems]);

  const filteredUnorderedItems = useMemo(() => {
    const q = unorderedSearch.trim().toLowerCase();
    return summary.unorderedItems.filter((item) => {
      if (unorderedCategory !== "الكل" && item.category !== unorderedCategory) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [summary.unorderedItems, unorderedCategory, unorderedSearch]);

  async function handleToggleItemAvailability(menuItemId: string) {
    setTogglingItemId(menuItemId);
    try {
      await toggleMenuItemAvailability(menuItemId);
      await onRefresh?.();
    } finally {
      setTogglingItemId(null);
    }
  }

  const filteredFeedbacks = useMemo(() => {
    if (filter === "issues") {
      return summary.allFeedbacks.filter(isIssueItem);
    }
    if (filter === "positive") {
      return summary.allFeedbacks.filter((fb) => !isIssueItem(fb));
    }
    return summary.allFeedbacks;
  }, [summary.allFeedbacks, filter]);

  async function handleToggleResolved(fb: Feedback) {
    setUpdatingId(fb.id);
    try {
      await toggleFeedbackResolved(fb.id, !fb.resolved);
      await onRefresh?.();
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section
        aria-label="ملخص الأداء"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-card border border-brand-border bg-brand-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-brand-sage">
              إجمالي الطلبات
            </span>
            <ClipboardList className="h-5 w-5 text-brand-dark" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-brand-dark">
            {summary.totalOrders}
          </p>
          <p className="mt-1 text-xs text-brand-sage">
            {summary.activeOrders} نشط · {summary.readyOrders} جاهز
          </p>
        </div>

        <div className="rounded-card border border-brand-border bg-brand-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-brand-sage">
              متوسط التقييم
            </span>
            <Star className="h-5 w-5 fill-amber-400 text-amber-500" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-brand-dark">
            {summary.averageRating > 0 ? `${summary.averageRating} / 5` : "—"}
          </p>
          <p className="mt-1 text-xs text-brand-sage">
            بناءً على {summary.feedbackCount} تقارير وتقييمات
          </p>
        </div>

        <div className="rounded-card border border-brand-border bg-brand-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-brand-sage">
              إجمالي المبيعات
            </span>
            <TrendingUp className="h-5 w-5 text-brand-dark" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-brand-dark">
            {summary.totalRevenue}{" "}
            <span className="text-base font-medium text-brand-sage">
              {CURRENCY_LABEL}
            </span>
          </p>
          <p className="mt-1 text-xs text-brand-sage">من جميع الطلبات المسجلة</p>
        </div>

        <div className="rounded-card border border-brand-border bg-brand-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-brand-sage">
              ملاحظات وبلاغات الزبائن
            </span>
            <MessageSquareQuote
              className="h-5 w-5 text-brand-dark"
              aria-hidden="true"
            />
          </div>
          <p className="mt-3 text-3xl font-bold text-brand-dark">
            {summary.issueCount}
          </p>
          <p className="mt-1 text-xs font-bold text-amber-800">
            {summary.unresolvedIssueCount > 0
              ? `${summary.unresolvedIssueCount} بانتظار المتابعة`
              : "جميع الملاحظات تمت معالجتها"}
          </p>
        </div>
      </section>

      {/* Demand Insights: Most Ordered vs Unordered Items */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section
          aria-label="الوجبات والأصناف الأكثر طلباً"
          className="rounded-card border border-[#b9934c]/45 bg-brand-surface p-5 shadow-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-brand-dark">
                <Flame className="h-4 w-4 text-brand-gold" aria-hidden="true" />
                الوجبات والأصناف الأكثر طلباً
              </h2>
              <p className="mt-0.5 text-xs text-brand-sage">
                طُلب {summary.orderedDishCount} صنف من أصل {summary.totalMenuCount}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "الكل" },
                { id: "أكل", label: "وجبات وأكل" },
                { id: "مشروبات", label: "مشروبات" },
                { id: "أخرى", label: "حلويات وأراجيل" },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                data-active={topFilter === btn.id}
                onClick={() => setTopFilter(btn.id)}
                className="btn-luxury min-h-[38px] rounded-pill px-3 py-1 text-xs font-bold"
              >
                {btn.label}
              </button>
            ))}
          </div>

          {filteredTopItems.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="لا توجد طلبات مسجلة لهذا التصنيف بعد"
                description="فور تأكيد الطلبات من الزبائن ستظهر هنا قائمة الأصناف الأكثر مبيعاً."
              />
            </div>
          ) : (
            <ul className="mt-4 max-h-[360px] space-y-2.5 overflow-y-auto pl-1">
              {filteredTopItems.slice(0, 15).map((item, idx) => (
                <li
                  key={item.menuItemId}
                  className="flex items-center justify-between gap-3 rounded-box border border-brand-border bg-brand-cream/65 p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-dark text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-brand-dark">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-brand-sage">
                        {item.category} · {item.orderCount} طلبات · {item.revenue}{" "}
                        {CURRENCY_LABEL}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-pill border border-[#b9934c]/55 bg-brand-gold-soft px-2.5 py-1 text-xs font-bold text-brand-dark">
                      {item.totalQuantity}×
                    </span>
                    {onEditMenuItemById ? (
                      <button
                        type="button"
                        onClick={() => onEditMenuItemById(item.menuItemId)}
                        aria-label={`تعديل ${item.name}`}
                        className="btn-luxury inline-flex min-h-[38px] items-center gap-1 rounded-box px-2.5 py-1 text-[11px] font-bold"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>تعديل</span>
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-label="أصناف لم تُطلب بعد"
          className="rounded-card border border-brand-border bg-brand-surface p-5 shadow-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-brand-dark">
                <PauseCircle className="h-4 w-4 text-brand-sage" aria-hidden="true" />
                الأشياء التي لم تُطلب ({summary.unorderedItems.length})
              </h2>
              <p className="mt-0.5 text-xs text-brand-sage">
                أصناف المنيو التي رصيد طلباتها صفر — يمكنك تعديلها أو إيقاف توفرها مباشرة
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-sage"
                aria-hidden="true"
              />
              <input
                type="search"
                value={unorderedSearch}
                onChange={(e) => setUnorderedSearch(e.target.value)}
                placeholder="ابحث ضمن غير المطلوبة..."
                className="min-h-[40px] w-full rounded-box border border-brand-border bg-brand-cream/70 pl-3 pr-9 text-xs text-brand-dark focus:border-brand-dark focus:outline-none"
              />
            </div>

            <select
              aria-label="تصفية الأصناف غير المطلوبة حسب التصنيف"
              value={unorderedCategory}
              onChange={(e) => setUnorderedCategory(e.target.value)}
              className="min-h-[40px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-xs font-bold text-brand-dark focus:border-brand-dark focus:outline-none"
            >
              {unorderedCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {filteredUnorderedItems.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="لا توجد أصناف غير مطلوبة في هذا البحث"
                description="جرّب تغيير التصنيف أو كلمة البحث."
              />
            </div>
          ) : (
            <ul className="mt-4 max-h-[360px] space-y-2 overflow-y-auto pl-1">
              {filteredUnorderedItems.slice(0, 30).map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-box border border-brand-border bg-brand-cream/55 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-brand-dark">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-brand-sage">
                      {item.category} · {item.price} {CURRENCY_LABEL}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={togglingItemId === item.id}
                      onClick={() => void handleToggleItemAvailability(item.id)}
                      className={`min-h-[38px] rounded-pill px-2.5 py-1 text-[11px] font-bold transition ${
                        item.available
                          ? "bg-brand-light-soft text-brand-dark"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {item.available ? "متوفر" : "موقوف"}
                    </button>
                    {onEditMenuItemById ? (
                      <button
                        type="button"
                        onClick={() => onEditMenuItemById(item.id)}
                        className="btn-luxury inline-flex min-h-[38px] items-center gap-1 rounded-box px-2.5 py-1 text-[11px] font-bold"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>تعديل</span>
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
              {filteredUnorderedItems.length > 30 ? (
                <li className="pt-1 text-center text-xs font-medium text-brand-sage">
                  يظهر أول ٣٠ صنف من أصل {filteredUnorderedItems.length} — استخدم البحث أو التصنيف أعلاه للتصفية
                </li>
              ) : null}
            </ul>
          )}
        </section>
      </div>

      {summary.tagBreakdown.length > 0 ? (
        <section
          aria-label="ملخص الملاحظات المتكررة"
          className="rounded-card border border-[#b9934c]/40 bg-brand-surface p-5 shadow-card"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-brand-dark">
            <AlertTriangle className="h-4 w-4 text-brand-gold" aria-hidden="true" />
            ملخص تقارير وملاحظات الزبائن بعد الأكل
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {summary.tagBreakdown.map((entry) => (
              <span
                key={entry.tag}
                className="inline-flex items-center gap-2 rounded-pill border border-brand-border bg-brand-cream px-3.5 py-1.5 text-xs font-bold text-brand-dark"
              >
                <span>{entry.tag}</span>
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-dark px-1.5 text-[11px] text-white">
                  {entry.count}
                </span>
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <section
        aria-label="تقارير وتقييمات الزبائن"
        className="rounded-card border border-brand-border bg-brand-surface p-5 shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-brand-dark">
            سجل تقارير وتقييمات الزبائن
          </h2>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `الكل (${summary.allFeedbacks.length})` },
                { id: "issues", label: `ملاحظات وبلاغات (${summary.issueCount})` },
                {
                  id: "positive",
                  label: `إيجابية (${
                    summary.allFeedbacks.length - summary.issueCount
                  })`,
                },
              ] as { id: ReportFilter; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                data-active={filter === btn.id}
                onClick={() => setFilter(btn.id)}
                className="btn-luxury min-h-[40px] rounded-pill px-3.5 py-1.5 text-xs font-bold"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {filteredFeedbacks.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="لا توجد تقارير في هذا الفلتر"
              description="عند إرسال الزبون لتقييم ما بعد الأكل أو الإبلاغ عن أي ملاحظة، سيظهر التقرير هنا فوراً."
            />
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {filteredFeedbacks.map((fb) => {
              const issue = isIssueItem(fb);
              const isResolved = Boolean(fb.resolved);
              return (
                <li
                  key={fb.id}
                  className={`rounded-box border p-4 ${
                    issue && !isResolved
                      ? "border-amber-400 bg-amber-50/65"
                      : "border-brand-border bg-brand-cream/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-pill bg-brand-light-soft px-3 py-1 text-xs font-bold text-brand-dark">
                        طاولة {fb.tableCode}
                      </span>
                      <span className="rounded-pill border border-brand-border bg-brand-surface px-2.5 py-0.5 text-[11px] font-bold text-brand-dark">
                        {fb.kind === "report"
                          ? "بلاغ مباشر من الشات"
                          : "تقرير بعد الأكل"}
                      </span>
                      {issue ? (
                        <span
                          className={`rounded-pill px-2.5 py-0.5 text-[11px] font-bold ${
                            isResolved
                              ? "bg-emerald-100 text-emerald-900"
                              : "bg-amber-200 text-amber-950"
                          }`}
                        >
                          {isResolved ? "تمت المعالجة ✓" : "بحاجة لمتابعة"}
                        </span>
                      ) : null}
                    </div>

                    {fb.rating > 0 ? (
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`${fb.rating} من 5 نجوم`}
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-4 w-4 ${
                              s <= fb.rating
                                ? "fill-amber-400 text-amber-500"
                                : "text-brand-border"
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] font-bold text-amber-900">
                        بلاغ فوري
                      </span>
                    )}
                  </div>

                  {fb.tags && fb.tags.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {fb.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-pill border border-[#b9934c]/50 bg-brand-surface px-2.5 py-1 text-[11px] font-bold text-brand-dark"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {fb.comment ? (
                    <p className="mt-2.5 text-sm font-medium text-brand-dark">
                      {fb.comment}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-brand-sage">
                      تقييم بدون تفاصيل نصية إضافية
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-brand-sage">
                    <span>
                      {new Date(fb.createdAt).toLocaleTimeString("ar-EG", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>

                    {issue ? (
                      <button
                        type="button"
                        disabled={updatingId === fb.id}
                        data-active={isResolved}
                        onClick={() => void handleToggleResolved(fb)}
                        className="btn-luxury inline-flex min-h-[38px] items-center gap-1.5 rounded-box px-3 py-1.5 text-xs font-bold disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {isResolved ? "إعادة فتح البلاغ" : "تمت المعالجة ✓"}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

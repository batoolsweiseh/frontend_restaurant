"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  MessageSquareQuote,
  Star,
  TrendingUp,
} from "lucide-react";
import { toggleFeedbackResolved } from "@/lib/api";
import { CURRENCY_LABEL } from "@/lib/constants";
import { AdminSummary, Feedback } from "@/lib/types";
import { EmptyState } from "@/components/ui/StateViews";

interface AdminSummaryCardsProps {
  summary: AdminSummary;
  onRefresh?: () => Promise<void> | void;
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
}: AdminSummaryCardsProps) {
  const [filter, setFilter] = useState<ReportFilter>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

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

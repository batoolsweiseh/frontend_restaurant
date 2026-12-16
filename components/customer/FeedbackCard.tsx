"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Star } from "lucide-react";
import { submitFeedback } from "@/lib/api";
import { RESTAURANT_NAME } from "@/lib/constants";
import { Feedback } from "@/lib/types";

export const POST_MEAL_REPORT_TAGS = [
  "كل إشي ممتاز وراقي",
  "الطلب طوّل / تأخر",
  "ناقص إشي بالطلب",
  "الأكل مش عاجبني",
  "الأكل وصل بارد",
  "الخدمة بحاجة لمتابعة",
] as const;

interface FeedbackCardProps {
  orderId: string;
  tableCode: string;
  existingFeedback: Feedback | null;
  onSubmitted: (feedback: Feedback) => void;
}

export function FeedbackCard({
  orderId,
  tableCode,
  existingFeedback,
  onSubmitted,
}: FeedbackCardProps) {
  const [rating, setRating] = useState<number>(existingFeedback?.rating ?? 0);
  const [selectedTags, setSelectedTags] = useState<string[]>(
    existingFeedback?.tags ?? []
  );
  const [comment, setComment] = useState<string>(existingFeedback?.comment ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  if (existingFeedback) {
    return (
      <section
        aria-label="تقييم التجربة"
        className="rounded-card border border-[#b9934c]/45 bg-brand-gold-soft/55 p-5 text-center shadow-card"
      >
        <CheckCircle2
          className="mx-auto h-9 w-9 text-brand-dark"
          aria-hidden="true"
        />
        <h3 className="mt-2.5 text-lg font-bold text-brand-dark">
          نوّرتونا وأسعدتونا في {RESTAURANT_NAME} ✦
        </h3>
        <p className="mt-1 text-sm text-brand-sage">
          رأيكم الغالي بيوصل لإدارتنا فوراً، ونتشرف بخدمتكم مجدداً في كل وقت.
        </p>
        <div
          className="mt-2 flex items-center justify-center gap-1"
          aria-label={`تقييمكم ${existingFeedback.rating} من 5`}
        >
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              className={`h-5 w-5 ${
                star <= existingFeedback.rating
                  ? "fill-[#b9934c] text-[#b9934c]"
                  : "text-brand-border"
              }`}
              aria-hidden="true"
            />
          ))}
        </div>
        {existingFeedback.tags && existingFeedback.tags.length > 0 ? (
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {existingFeedback.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-pill border border-[#b9934c]/55 bg-brand-surface px-2.5 py-1 text-[11px] font-bold text-brand-dark"
              >
                {tag}
              </span>
            ))}
          </div>
        ) : null}
        {existingFeedback.comment ? (
          <p className="mt-2 text-xs text-brand-dark">
            “{existingFeedback.comment}”
          </p>
        ) : null}
      </section>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setError("الرجاء اختيار التقييم بالنجوم أولاً");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const saved = await submitFeedback({
        orderId,
        tableCode,
        rating,
        kind: "review",
        tags: selectedTags,
        comment,
      });
      onSubmitted(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر إرسال التقييم");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-card border border-[#b9934c]/40 bg-brand-surface p-5 shadow-card"
    >
      <p className="luxury-italic text-xs font-bold text-brand-dark">
        <span className="ml-1 not-italic text-brand-gold">✦</span>
        {RESTAURANT_NAME} <span dir="ltr">Baron Palace</span>
      </p>
      <h3 className="mt-1.5 text-lg font-bold text-brand-dark">
        صحتين وهناء! كيف كانت تجربتكم اليوم؟
      </h3>
      <p className="mt-1 text-sm text-brand-sage">
        ملاحظاتكم تهمّنا لنرتقي دائماً بمستوى الخدمة والمذاق.
      </p>

      <div
        className="mt-4 flex items-center justify-center gap-2"
        role="radiogroup"
        aria-label="التقييم بالنجوم"
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= rating;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={rating === star}
              aria-label={`${star} من 5 نجوم`}
              onClick={() => {
                setRating(star);
                setError(null);
              }}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-box border border-transparent transition hover:bg-brand-gold-soft/50 focus-visible:outline-2 focus-visible:outline-brand-dark"
            >
              <Star
                className={`h-8 w-8 transition ${
                  active
                    ? "scale-110 fill-[#b9934c] text-[#b9934c]"
                    : "text-brand-border"
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        <p className="flex items-center gap-1.5 text-sm font-bold text-brand-dark">
          <AlertTriangle className="h-4 w-4 text-brand-gold" aria-hidden="true" />
          ملاحظات سريعة بعد الأكل (اختياري)
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {POST_MEAL_REPORT_TAGS.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                data-active={active}
                aria-pressed={active}
                onClick={() => toggleTag(tag)}
                className="btn-luxury min-h-[44px] rounded-pill px-3.5 py-2 text-xs font-bold"
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        <label
          htmlFor={`feedback-comment-${orderId}`}
          className="block text-sm font-bold text-brand-dark"
        >
          تفاصيل إضافية (اختياري)
        </label>
        <textarea
          id={`feedback-comment-${orderId}`}
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="مثلاً: تأخر الطلب أو ناقص صوص/ملاعق أو انطباعكم عن الطعم..."
          className="mt-1.5 w-full rounded-box border border-brand-border bg-brand-cream/60 p-3 text-base text-brand-dark placeholder:text-brand-sage focus:border-brand-gold focus:outline-none sm:text-sm"
        />
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-xs font-bold text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="btn-luxury mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-box px-5 py-3 text-base font-bold disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            جاري الإرسال...
          </>
        ) : (
          "إرسال التقييم ✦"
        )}
      </button>
    </form>
  );
}

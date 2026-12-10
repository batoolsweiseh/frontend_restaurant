import React from "react";
import { AlertCircle, Inbox, Loader2, RefreshCw } from "lucide-react";

export function LoadingState({
  message = "جاري التحميل...",
}: {
  message?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-card border border-brand-border bg-brand-surface p-8 text-center shadow-card"
    >
      <Loader2 className="h-8 w-8 animate-spin text-brand-dark" aria-hidden="true" />
      <p className="text-sm font-medium text-brand-sage">{message}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-brand-border bg-brand-surface/80 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-muted text-brand-dark">
        {icon ?? <Inbox className="h-6 w-6" aria-hidden="true" />}
      </div>
      <div className="space-y-1">
        <p className="text-base font-bold text-brand-dark">{title}</p>
        {description ? (
          <p className="text-sm text-brand-sage">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "صار خطأ غير متوقع",
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-card border border-red-200 bg-red-50/90 p-6 text-center text-red-900"
    >
      <AlertCircle className="h-8 w-8 text-red-700" aria-hidden="true" />
      <div className="space-y-1">
        <p className="text-base font-bold">{title}</p>
        {description ? <p className="text-sm text-red-800">{description}</p> : null}
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="btn-luxury inline-flex min-h-[44px] items-center gap-2 rounded-box px-5 py-2.5 text-sm font-bold"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          إعادة المحاولة
        </button>
      ) : null}
    </div>
  );
}

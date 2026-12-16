import React from "react";
import { RESTAURANT_NAME, RESTAURANT_NAME_EN } from "@/lib/constants";

interface BrandTitleProps {
  compact?: boolean;
  dark?: boolean;
}

export function BaronEmblem({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[11px] border border-[#b9934c]/75 bg-[#e6dccb] shadow-sm ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/baron-crest.jpg"
        alt="شعار قصر البارون"
        className="h-full w-full object-cover"
      />
    </span>
  );
}

export function BaronCorners({ gold = false }: { gold?: boolean }) {
  const strokeCls = gold ? "border-[#d8b36a]/85" : "border-[#b9934c]/60";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-2.5 z-0">
      <span className={`absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 ${strokeCls}`} />
      <span className={`absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 ${strokeCls}`} />
      <span className={`absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 ${strokeCls}`} />
      <span className={`absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 ${strokeCls}`} />
    </div>
  );
}

export function BaronSectionDivider({
  title,
  dark = false,
}: {
  title: string;
  dark?: boolean;
}) {
  return (
    <div className="flex items-center justify-center gap-3 py-2">
      <span
        className={`h-[1px] flex-1 bg-gradient-to-l ${
          dark ? "from-[#d8b36a]/80" : "from-[#b9934c]/70"
        } to-transparent`}
      />
      <span
        className={`luxury-italic text-base font-bold tracking-wide ${
          dark ? "text-[#e7c478]" : "text-brand-dark"
        }`}
      >
        <span
          className={`ml-1.5 not-italic ${
            dark ? "text-[#e7c478]" : "text-brand-gold"
          }`}
        >
          ✦
        </span>
        {title}
        <span
          className={`mr-1.5 not-italic ${
            dark ? "text-[#e7c478]" : "text-brand-gold"
          }`}
        >
          ✦
        </span>
      </span>
      <span
        className={`h-[1px] flex-1 bg-gradient-to-r ${
          dark ? "from-[#d8b36a]/80" : "from-[#b9934c]/70"
        } to-transparent`}
      />
    </div>
  );
}

export function BrandTitle({ compact = false, dark = false }: BrandTitleProps) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 ${
        dark ? "text-[#f2d48e]" : "text-brand-dark"
      }`}
    >
      <BaronEmblem className={compact ? "h-9 w-9" : "h-11 w-11"} />
      <span className="inline-flex flex-col leading-tight">
        <span
          className={`luxury-italic font-bold tracking-wide ${
            dark ? "text-[#f2d48e]" : "text-brand-dark"
          } ${compact ? "text-base" : "text-lg sm:text-xl"}`}
        >
          {RESTAURANT_NAME}
        </span>
        <span
          dir="ltr"
          className={`luxury-italic font-semibold tracking-[0.08em] ${
            dark ? "text-[#dfd0b2]" : "text-brand-dark/80"
          } ${compact ? "text-[11px]" : "text-xs sm:text-sm"}`}
        >
          {RESTAURANT_NAME_EN}
        </span>
      </span>
    </span>
  );
}

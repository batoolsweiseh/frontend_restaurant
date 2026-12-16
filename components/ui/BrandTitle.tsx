import React from "react";
import { RESTAURANT_NAME, RESTAURANT_NAME_EN } from "@/lib/constants";

interface BrandTitleProps {
  compact?: boolean;
  dark?: boolean;
}

export function AbuSalimAvatar({
  className = "h-10 w-10",
}: {
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#c8a055]/80 bg-[#faf4e4] shadow-sm ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
      >
        <circle cx="32" cy="32" r="32" fill="#FBF5E6" />
        {/* Shoulders & Waistcoat */}
        <path
          d="M12 64C12 52 20 46 32 46C44 46 52 52 52 64H12Z"
          fill="#1B1815"
        />
        {/* Crisp White Shirt Collar */}
        <path d="M25 46L32 58L39 46H25Z" fill="#FFFFFF" />
        <path d="M29.5 49L32 52L34.5 49L32 47.5L29.5 49Z" fill="#B9934C" />
        {/* Neck & Warm Face */}
        <rect x="28" y="40" width="8" height="8" rx="4" fill="#E8B98D" />
        <ellipse cx="32" cy="31" rx="11.5" ry="13" fill="#F1C69D" />
        {/* Ears */}
        <circle cx="20.5" cy="32" r="2.6" fill="#E8B98D" />
        <circle cx="43.5" cy="32" r="2.6" fill="#E8B98D" />
        {/* Classic Burgundy Levantine Tarboosh (Fez) */}
        <path
          d="M20.5 23L22.8 11.5C23.2 9.8 25 9 32 9C39 9 40.8 9.8 41.2 11.5L43.5 23C39.5 24.4 24.5 24.4 20.5 23Z"
          fill="#8E1F2A"
        />
        <ellipse cx="32" cy="11.2" rx="8.8" ry="2.2" fill="#A92835" />
        {/* Tarboosh Black Tassel */}
        <path
          d="M35 11C39 12 42.5 14 43.2 21.5"
          stroke="#1A1715"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="43.2" cy="22" r="1.7" fill="#1A1715" />
        {/* Friendly Eyes & Eyebrows */}
        <path
          d="M24.8 28.2C26 27.3 27.6 27.3 28.8 28"
          stroke="#3E2A1E"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M35.2 28C36.4 27.3 38 27.3 39.2 28.2"
          stroke="#3E2A1E"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="27" cy="30.6" r="1.4" fill="#2A1C14" />
        <circle cx="37" cy="30.6" r="1.4" fill="#2A1C14" />
        {/* Warm Mustache & Smile */}
        <path
          d="M25.5 36.2C27.5 34.4 30.2 34.8 32 36C33.8 34.8 36.5 34.4 38.5 36.2C36.8 37.3 34 37.2 32 36.5C30 37.2 27.2 37.3 25.5 36.2Z"
          fill="#3E2A1E"
        />
        <path
          d="M28.8 38.4C30.4 40 33.6 40 35.2 38.4"
          stroke="#9E4B3A"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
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

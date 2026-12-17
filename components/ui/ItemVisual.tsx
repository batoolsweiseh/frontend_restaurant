import React from "react";

interface ItemVisualProps {
  image: string;
  alt: string;
  size?: "sm" | "md" | "lg";
}

export function ItemVisual({ image, alt, size = "md" }: ItemVisualProps) {
  const isImageUrl =
    image.startsWith("http://") ||
    image.startsWith("https://") ||
    image.startsWith("/") ||
    image.startsWith("data:");

  const sizeClass =
    size === "sm"
      ? "h-12 w-12 text-2xl rounded-box"
      : size === "lg"
        ? "h-16 w-16 text-3xl rounded-card"
        : "h-14 w-14 text-2xl rounded-box";

  if (isImageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt={alt}
        className={`${sizeClass} shrink-0 border border-[#dfd2b8] bg-brand-muted object-cover shadow-sm`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center border border-brand-border bg-brand-muted`}
    >
      <span>{image || "🍽️"}</span>
    </div>
  );
}

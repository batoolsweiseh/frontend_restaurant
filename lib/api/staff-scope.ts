import type { StaffRole } from "@/lib/types";

export function detectStaffScopeFromPath(pathname: string): StaffRole | null {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "admin";
  if (pathname === "/captain" || pathname.startsWith("/captain/")) return "captain";
  if (pathname === "/kitchen" || pathname.startsWith("/kitchen/")) return "kitchen";
  if (pathname === "/bar" || pathname.startsWith("/bar/")) return "bar";
  if (pathname === "/shisha" || pathname.startsWith("/shisha/")) return "shisha";
  return null;
}

export function extractCustomerTableCodeFromPath(
  pathname: string
): string | undefined {
  const rawTableCode = pathname.match(/^\/t\/([^/]+)/)?.[1];
  if (!rawTableCode) return undefined;
  try {
    return decodeURIComponent(rawTableCode);
  } catch {
    return rawTableCode;
  }
}

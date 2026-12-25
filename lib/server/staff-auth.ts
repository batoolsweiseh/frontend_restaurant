export const STAFF_SCOPES = [
  "admin",
  "captain",
  "kitchen",
  "bar",
  "shisha",
] as const;

export type StaffScope = (typeof STAFF_SCOPES)[number];

export const LEGACY_STAFF_COOKIE = "staff_token";

export function parseStaffScope(value: unknown): StaffScope | null {
  if (typeof value !== "string") return null;
  return (STAFF_SCOPES as readonly string[]).includes(value)
    ? (value as StaffScope)
    : null;
}

export function getScopedCookieName(scope: StaffScope): string {
  return `staff_token_${scope}`;
}

export function getStaffCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export interface CookieReader {
  get(name: string): { value: string } | undefined;
}

export function resolveStaffAuthToken(
  cookieStore: CookieReader,
  scope: StaffScope | null
): { token: string | undefined; isScopedCookie: boolean } {
  if (scope) {
    const scopedToken = cookieStore.get(getScopedCookieName(scope))?.value;
    if (scopedToken) {
      return { token: scopedToken, isScopedCookie: true };
    }
    if (scope !== "admin") {
      const adminToken = cookieStore.get(getScopedCookieName("admin"))?.value;
      if (adminToken) {
        return { token: adminToken, isScopedCookie: false };
      }
    }
    return { token: undefined, isScopedCookie: false };
  }

  const fallbackToken =
    cookieStore.get(getScopedCookieName("admin"))?.value ??
    cookieStore.get(LEGACY_STAFF_COOKIE)?.value;
  return { token: fallbackToken, isScopedCookie: false };
}

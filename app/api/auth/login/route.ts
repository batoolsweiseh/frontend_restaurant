import { NextRequest, NextResponse } from "next/server";
import { fetchBackendJson, resolveBackendUrl } from "@/lib/server/backend-proxy";
import {
  getScopedCookieName,
  getStaffCookieOptions,
  LEGACY_STAFF_COOKIE,
  parseStaffScope,
  type StaffScope,
} from "@/lib/server/staff-auth";

export const maxDuration = 60;

interface LoginPayload {
  email?: unknown;
  password?: unknown;
  scope?: unknown;
}

interface LoginResponseData {
  data?: {
    token?: unknown;
    expiresIn?: unknown;
    staff?: { role?: unknown } & Record<string, unknown>;
  };
}

const ROLE_LABELS: Record<StaffScope, string> = {
  admin: "الإدارة",
  captain: "الكابتن",
  kitchen: "المطبخ",
  bar: "البار",
  shisha: "الأراجيل والفحم",
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  const target = resolveBackendUrl("/api/v1/auth/login");
  if (!target.ok) return target.response;

  let payload: LoginPayload;
  try {
    payload = (await request.json()) as LoginPayload;
  } catch {
    return NextResponse.json(
      { status: "error", message: "بيانات تسجيل الدخول غير صالحة" },
      { status: 400 }
    );
  }

  const requestedScope = parseStaffScope(payload?.scope);
  if (payload?.scope !== undefined && !requestedScope) {
    return NextResponse.json(
      { status: "error", message: "نطاق الشاشة غير صالح" },
      { status: 400 }
    );
  }

  const response = await fetchBackendJson(target.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: payload?.email,
      password: payload?.password,
    }),
  });
  if (!response.ok) return response.response;

  const result = (response.data ?? {}) as LoginResponseData;
  if (response.status >= 400) {
    return NextResponse.json(result, { status: response.status });
  }

  const token = result?.data?.token;
  const staff = result?.data?.staff;
  const staffRole = parseStaffScope(staff?.role);
  if (typeof token !== "string" || !staff || !staffRole) {
    return NextResponse.json(
      { status: "error", message: "استجابة تسجيل الدخول من الباك اند غير صالحة" },
      { status: 502 }
    );
  }

  if (requestedScope && staffRole !== "admin" && staffRole !== requestedScope) {
    return NextResponse.json(
      {
        status: "error",
        message: `هذا الحساب (${ROLE_LABELS[staffRole]}) لا يملك صلاحية الدخول إلى شاشة ${ROLE_LABELS[requestedScope]}. استخدم حساب ${ROLE_LABELS[requestedScope]} أو الإدارة.`,
      },
      { status: 403 }
    );
  }

  const cookieScope: StaffScope = requestedScope ?? staffRole;
  const maxAge = Number.isSafeInteger(result.data?.expiresIn)
    ? (result.data?.expiresIn as number)
    : 8 * 60 * 60;

  const nextResponse = NextResponse.json({
    status: "success",
    data: { staff, scope: cookieScope, inherited: false },
  });
  nextResponse.cookies.set(
    getScopedCookieName(cookieScope),
    token,
    getStaffCookieOptions(maxAge)
  );
  // Clear legacy shared cookie so older single-session cookies don't conflict.
  if (request.cookies.get(LEGACY_STAFF_COOKIE)?.value) {
    nextResponse.cookies.set(LEGACY_STAFF_COOKIE, "", getStaffCookieOptions(0));
  }
  return nextResponse;
}

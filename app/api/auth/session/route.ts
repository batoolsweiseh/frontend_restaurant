import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { fetchBackendJson, resolveBackendUrl } from "@/lib/server/backend-proxy";
import {
  parseStaffScope,
  resolveStaffAuthToken,
} from "@/lib/server/staff-auth";

export const maxDuration = 60;

export async function GET(request: NextRequest): Promise<NextResponse> {
  const scopeParam = request.nextUrl.searchParams.get("scope");
  const staffScope = parseStaffScope(scopeParam);
  if (scopeParam !== null && !staffScope) {
    return NextResponse.json(
      { status: "error", message: "نطاق الشاشة غير صالح" },
      { status: 400 }
    );
  }

  const { token, isScopedCookie } = resolveStaffAuthToken(
    await cookies(),
    staffScope
  );
  if (!token) {
    return NextResponse.json(
      { status: "error", message: "يلزم تسجيل الدخول" },
      { status: 401 }
    );
  }

  const target = resolveBackendUrl("/api/v1/auth/session");
  if (!target.ok) return target.response;

  const result = await fetchBackendJson(target.url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!result.ok) return result.response;

  if (result.status >= 400) {
    return new NextResponse(result.rawBody, {
      status: result.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  }

  const payload = result.data as {
    status?: string;
    data?: Record<string, unknown>;
  } | null;

  return NextResponse.json(
    {
      status: payload?.status ?? "success",
      data: {
        ...(payload?.data ?? {}),
        ...(staffScope
          ? { scope: staffScope, inherited: !isScopedCookie }
          : {}),
      },
    },
    {
      status: result.status,
      headers: { "Cache-Control": "no-store" },
    }
  );
}

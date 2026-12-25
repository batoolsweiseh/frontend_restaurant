import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { fetchBackendJson, resolveBackendUrl } from "@/lib/server/backend-proxy";
import {
  parseStaffScope,
  resolveStaffAuthToken,
} from "@/lib/server/staff-auth";

export const maxDuration = 60;

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestedScope = request.nextUrl.searchParams.get("scope");
  const staffScopeParam = request.nextUrl.searchParams.get("staffScope");
  const staffScope = parseStaffScope(staffScopeParam);
  if (staffScopeParam !== null && !staffScope) {
    return NextResponse.json(
      { status: "error", message: "نطاق الشاشة غير صالح" },
      { status: 400 }
    );
  }

  const forceCustomerScope = requestedScope === "customer";
  const { token } = forceCustomerScope
    ? { token: undefined }
    : resolveStaffAuthToken(await cookies(), staffScope);

  if (requestedScope === "staff" && !token) {
    return NextResponse.json(
      { status: "error", message: "يلزم تسجيل الدخول" },
      { status: 401 }
    );
  }

  const target = resolveBackendUrl("/api/v1/sync", {
    scope: token ? "staff" : "customer",
    tableCode: token
      ? undefined
      : request.nextUrl.searchParams.get("tableCode") ?? undefined,
    view: token && staffScope === "captain" ? "captain" : undefined,
  });
  if (!target.ok) return target.response;

  const result = await fetchBackendJson(target.url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!result.ok) return result.response;

  return new NextResponse(result.rawBody, {
    status: result.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const staffScopeParam = request.nextUrl.searchParams.get("staffScope");
  const staffScope = parseStaffScope(staffScopeParam);
  if (staffScopeParam !== null && !staffScope) {
    return NextResponse.json(
      { status: "error", message: "نطاق الشاشة غير صالح" },
      { status: 400 }
    );
  }

  const target = resolveBackendUrl("/api/v1/sync");
  if (!target.ok) return target.response;

  const { token } = resolveStaffAuthToken(await cookies(), staffScope);
  const result = await fetchBackendJson(target.url, {
    method: "POST",
    headers: {
      "Content-Type": request.headers.get("Content-Type") ?? "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: await request.text(),
  });
  if (!result.ok) return result.response;

  return new NextResponse(result.rawBody, {
    status: result.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

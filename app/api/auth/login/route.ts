import { NextRequest, NextResponse } from "next/server";
import { fetchBackendJson, resolveBackendUrl } from "@/lib/server/backend-proxy";

export const maxDuration = 60;

interface LoginResponseData {
  data?: {
    token?: unknown;
    expiresIn?: unknown;
    staff?: { role?: unknown } & Record<string, unknown>;
  };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const target = resolveBackendUrl("/api/v1/auth/login");
  if (!target.ok) return target.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { status: "error", message: "بيانات تسجيل الدخول غير صالحة" },
      { status: 400 }
    );
  }

  const response = await fetchBackendJson(target.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) return response.response;

  const result = (response.data ?? {}) as LoginResponseData;
  if (response.status >= 400) {
    return NextResponse.json(result, { status: response.status });
  }

  const token = result?.data?.token;
  const staff = result?.data?.staff;
  if (typeof token !== "string" || !staff || typeof staff.role !== "string") {
    return NextResponse.json(
      { status: "error", message: "استجابة تسجيل الدخول من الباك اند غير صالحة" },
      { status: 502 }
    );
  }

  const nextResponse = NextResponse.json({ status: "success", data: { staff } });
  nextResponse.cookies.set("staff_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Number.isSafeInteger(result.data?.expiresIn)
      ? (result.data?.expiresIn as number)
      : 8 * 60 * 60,
  });
  return nextResponse;
}

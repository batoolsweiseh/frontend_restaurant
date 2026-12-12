import { NextRequest, NextResponse } from "next/server";

function getBackendBaseUrl(): string | null {
  const configured = process.env.BACKEND_API_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return process.env.NODE_ENV === "production" ? null : "http://localhost:3001";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) {
    return NextResponse.json(
      { status: "error", message: "عنوان الباك اند غير مضبوط على الخادم" },
      { status: 500 }
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { status: "error", message: "بيانات تسجيل الدخول غير صالحة" },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) {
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
      maxAge: Number.isSafeInteger(result.data.expiresIn) ? result.data.expiresIn : 8 * 60 * 60,
    });
    return nextResponse;
  } catch {
    return NextResponse.json(
      { status: "error", message: "تعذر الاتصال بباك اند المطعم" },
      { status: 502 }
    );
  }
}

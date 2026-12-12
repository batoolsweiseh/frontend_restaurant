import { cookies } from "next/headers";
import { NextResponse } from "next/server";

function getBackendBaseUrl(): string | null {
  const configured = process.env.BACKEND_API_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return process.env.NODE_ENV === "production" ? null : "http://localhost:3001";
}

export async function GET(): Promise<NextResponse> {
  const token = (await cookies()).get("staff_token")?.value;
  if (!token) {
    return NextResponse.json(
      { status: "error", message: "يلزم تسجيل الدخول" },
      { status: 401 }
    );
  }

  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) {
    return NextResponse.json(
      { status: "error", message: "عنوان الباك اند غير مضبوط على الخادم" },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(`${baseUrl}/api/v1/auth/session`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { status: "error", message: "تعذر الاتصال بباك اند المطعم" },
      { status: 502 }
    );
  }
}

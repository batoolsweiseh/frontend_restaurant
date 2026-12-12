import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

function getBackendBaseUrl(): string | null {
  const configured = process.env.BACKEND_API_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return process.env.NODE_ENV === "production" ? null : "http://localhost:3001";
}

function backendUnavailable(): NextResponse {
  return NextResponse.json(
    { status: "error", message: "عنوان الباك اند غير مضبوط على الخادم" },
    { status: 500 }
  );
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) return backendUnavailable();

  const forceCustomerScope = request.nextUrl.searchParams.get("scope") === "customer";
  const token = forceCustomerScope ? undefined : (await cookies()).get("staff_token")?.value;
  const backendUrl = new URL(`${baseUrl}/api/v1/sync`);
  if (token) {
    backendUrl.searchParams.set("scope", "staff");
  } else {
    backendUrl.searchParams.set("scope", "customer");
    const tableCode = request.nextUrl.searchParams.get("tableCode");
    if (tableCode) backendUrl.searchParams.set("tableCode", tableCode);
  }

  try {
    const response = await fetch(backendUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      cache: "no-store",
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch {
    return NextResponse.json(
      { status: "error", message: "تعذر الاتصال بباك اند المطعم" },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) return backendUnavailable();

  const token = (await cookies()).get("staff_token")?.value;
  try {
    const response = await fetch(`${baseUrl}/api/v1/sync`, {
      method: "POST",
      headers: {
        "Content-Type": request.headers.get("Content-Type") ?? "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: await request.text(),
      cache: "no-store",
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch {
    return NextResponse.json(
      { status: "error", message: "تعذر الاتصال بباك اند المطعم" },
      { status: 502 }
    );
  }
}

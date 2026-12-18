import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { fetchBackendJson, resolveBackendUrl } from "@/lib/server/backend-proxy";

export const maxDuration = 60;

export async function GET(): Promise<NextResponse> {
  const token = (await cookies()).get("staff_token")?.value;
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

  return new NextResponse(result.rawBody, {
    status: result.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

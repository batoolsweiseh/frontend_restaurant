import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { fetchBackendJson, resolveBackendUrl } from "@/lib/server/backend-proxy";

export const maxDuration = 60;

export async function GET(request: NextRequest): Promise<NextResponse> {
  const forceCustomerScope = request.nextUrl.searchParams.get("scope") === "customer";
  const token = forceCustomerScope ? undefined : (await cookies()).get("staff_token")?.value;

  const target = resolveBackendUrl("/api/v1/sync", {
    scope: token ? "staff" : "customer",
    tableCode: token ? undefined : request.nextUrl.searchParams.get("tableCode") ?? undefined,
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
  const target = resolveBackendUrl("/api/v1/sync");
  if (!target.ok) return target.response;

  const token = (await cookies()).get("staff_token")?.value;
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

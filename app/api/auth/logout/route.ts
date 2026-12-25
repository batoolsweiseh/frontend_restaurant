import { NextRequest, NextResponse } from "next/server";
import {
  getScopedCookieName,
  getStaffCookieOptions,
  LEGACY_STAFF_COOKIE,
  parseStaffScope,
  STAFF_SCOPES,
} from "@/lib/server/staff-auth";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let requestedScope: string | undefined;
  try {
    const body = (await request.json()) as { scope?: unknown };
    if (typeof body?.scope === "string") {
      requestedScope = body.scope;
    }
  } catch {
    // Allow empty POST body to log out all sessions for backward compatibility.
  }

  const response = NextResponse.json({ status: "success" });
  const parsedScope = parseStaffScope(requestedScope);

  if (parsedScope) {
    response.cookies.set(
      getScopedCookieName(parsedScope),
      "",
      getStaffCookieOptions(0)
    );
    if (parsedScope === "admin") {
      response.cookies.set(LEGACY_STAFF_COOKIE, "", getStaffCookieOptions(0));
    }
    return response;
  }

  for (const scope of STAFF_SCOPES) {
    response.cookies.set(
      getScopedCookieName(scope),
      "",
      getStaffCookieOptions(0)
    );
  }
  response.cookies.set(LEGACY_STAFF_COOKIE, "", getStaffCookieOptions(0));
  return response;
}

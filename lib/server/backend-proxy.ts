import { NextResponse } from "next/server";

const UPSTREAM_TIMEOUT_MS = 55_000;

function normalizeConfiguredUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  let cleaned = raw.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  if (!cleaned) return null;
  cleaned = cleaned.replace(/\/+$/, "");
  // Guard against BACKEND_API_URL mistakenly including /api/v1
  cleaned = cleaned.replace(/\/api\/v1$/i, "");
  return cleaned;
}

export function resolveBackendUrl(
  path: string,
  searchParams?: Record<string, string | undefined>
): { ok: true; url: URL } | { ok: false; response: NextResponse } {
  const configured = normalizeConfiguredUrl(process.env.BACKEND_API_URL);
  const baseUrl =
    configured ?? (process.env.NODE_ENV === "production" ? null : "http://localhost:3001");

  if (!baseUrl) {
    return {
      ok: false,
      response: NextResponse.json(
        { status: "error", message: "عنوان الباك اند غير مضبوط على الخادم" },
        { status: 500 }
      ),
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(`${baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { status: "error", message: "عنوان الباك اند (BACKEND_API_URL) غير صالح" },
        { status: 500 }
      ),
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      response: NextResponse.json(
        { status: "error", message: "عنوان الباك اند (BACKEND_API_URL) يجب أن يبدأ بـ http أو https" },
        { status: 500 }
      ),
    };
  }

  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      if (value !== undefined) {
        parsed.searchParams.set(key, value);
      }
    }
  }

  return { ok: true, url: parsed };
}

function tryParseJson(rawBody: string): { valid: true; data: unknown } | { valid: false } {
  const trimmed = rawBody.trim();
  if (!trimmed) {
    return { valid: true, data: null };
  }
  try {
    return { valid: true, data: JSON.parse(trimmed) };
  } catch {
    return { valid: false };
  }
}

export async function fetchBackendJson(
  url: URL,
  init: RequestInit = {}
): Promise<
  | { ok: true; status: number; data: unknown; rawBody: string }
  | { ok: false; response: NextResponse }
> {
  const headers = new Headers(init.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (!headers.has("ngrok-skip-browser-warning")) {
    headers.set("ngrok-skip-browser-warning", "true");
  }

  let response: Response;
  let rawBody: string;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      cache: "no-store",
      signal: init.signal ?? AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    rawBody = await response.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { status: "error", message: "تعذر الاتصال بباك اند المطعم" },
        { status: 502 }
      ),
    };
  }
  if (response.status === 204 || !rawBody.trim()) {
    if (response.ok) {
      return { ok: true, status: response.status, data: null, rawBody };
    }
    return {
      ok: false,
      response: NextResponse.json(
        { status: "error", message: `استجابة فارغة من باك اند المطعم (${response.status})` },
        { status: response.status >= 400 ? response.status : 502 }
      ),
    };
  }

  const parsed = tryParseJson(rawBody);
  if (!parsed.valid) {
    const contentType = response.headers.get("Content-Type") ?? "unknown";
    const titleMatch = rawBody.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const htmlTitle = titleMatch
      ? titleMatch[1].replace(/\s+/g, " ").trim().slice(0, 80)
      : "";
    console.error(
      `[backend-proxy] Expected JSON from ${url.origin}${url.pathname} (status ${response.status}, content-type ${contentType}), received non-JSON body starting with: ${rawBody.trim().slice(0, 80)}`
    );
    return {
      ok: false,
      response: NextResponse.json(
        {
          status: "error",
          message: `استجابة باك اند المطعم غير صالحة (${response.status} من ${url.host}${htmlTitle ? ` — ${htmlTitle}` : ""})؛ تأكد من تشغيل الباك اند وصحة BACKEND_API_URL`,
        },
        { status: 502 }
      ),
    };
  }

  return { ok: true, status: response.status, data: parsed.data, rawBody };
}

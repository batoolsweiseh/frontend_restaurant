export async function parseApiJson<T>(
  res: Response,
  fallbackErrorMessage: string
): Promise<T> {
  const rawText = await res.text();
  const trimmed = rawText.trim();
  const contentType = (res.headers.get("content-type") ?? "").toLowerCase();

  let data: unknown = null;
  if (trimmed) {
    try {
      data = JSON.parse(trimmed);
    } catch {
      const looksLikeHtml =
        contentType.includes("text/html") ||
        trimmed.startsWith("<!DOCTYPE") ||
        trimmed.startsWith("<html") ||
        trimmed.startsWith("<");
      if (looksLikeHtml) {
        throw new Error(
          `تعذر الاتصال بخادم القائمة (تم استلام صفحة HTML بدلاً من بيانات JSON — الحالة ${res.status}). تأكد من تشغيل الباك اند وصحة إعدادات الخادم.`
        );
      }
      throw new Error(
        `${fallbackErrorMessage} (استجابة غير صالحة من الخادم ${res.status})`
      );
    }
  }

  if (!res.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "message" in data &&
      typeof (data as { message?: unknown }).message === "string" &&
      (data as { message: string }).message.trim()
        ? (data as { message: string }).message
        : `${fallbackErrorMessage} (${res.status})`;
    throw new Error(message);
  }

  if (data === null) {
    throw new Error(`${fallbackErrorMessage} (استجابة فارغة من الخادم)`);
  }

  return data as T;
}

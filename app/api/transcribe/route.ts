import { NextRequest, NextResponse } from "next/server";

const GROQ_TRANSCRIBE_URL =
  "https://api.groq.com/openai/v1/audio/transcriptions";
const PRIMARY_WHISPER_MODEL = "whisper-large-v3";
const FALLBACK_WHISPER_MODEL = "whisper-large-v3-turbo";
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

const CULINARY_WHISPER_PROMPT =
  "أهلاً بكم في مطعم قصر البارون، شو بتحبوا تطلبوا من الأكل والمشروبات والحلويات والأراجيل؟";

const WHISPER_SILENCE_HALLUCINATIONS = [
  "اشتركوا في القناة",
  "لا تنسوا الاشتراك",
  "شكراً للمشاهدة",
  "شكرا للمشاهدة",
  "ترجمة نانسي قنقر",
  "أهلاً بكم في مطعم قصر البارون",
  "شو بتحبوا تطلبوا من الأكل",
  "subtitles by",
  "thank you for watching",
];

const PHONETIC_FIXES: [RegExp, string][] = [
  [/\bبدفاهيتا\b/g, "بدي فاهيتا"],
  [/\bبدفاهتة\b/g, "بدي فاهيتا"],
  [/(^|\s)فاهت[ةه](?=\s|$|[.،؟])/g, "$1فاهيتا"],
  [/(^|\s)فهيتا(?=\s|$|[.،؟])/g, "$1فاهيتا"],
  [/(^|\s)مهيتو(?=\s|$|[.،؟])/g, "$1موهيتو"],
  [/(^|\s)ونعنى(?=\s|$|[.،؟])/g, "$1ونعنع"],
  [/(^|\s)نعنى(?=\s|$|[.،؟])/g, "$1نعنع"],
  [/(^|\s)سباستيان(?=\s|$|[.،؟])/g, "$1سيباستيان"],
  [/(^|\s)اركيل[ةه](?=\s|$|[.،؟])/g, "$1أرجيلة"],
  [/(^|\s)أركيل[ةه](?=\s|$|[.،؟])/g, "$1أرجيلة"],
  [/(^|\s)موحود(?=\s|$|[.،؟])/g, "$1موجود"],
  [/(^|\s)طبعي(?=\s|$|[.،؟])/g, "$1طبيعي"],
  [/(في|بدي|عندكم|عندك|اعطيني|أعطيني|هات)\s+قولة(?=\s|$|[.،؟])/g, "$1 كولا"],
];

function fixCulinaryPhoneticTypos(rawText: string): string {
  let out = rawText.replace(/\s+/g, " ").trim();
  for (const [pattern, replacement] of PHONETIC_FIXES) {
    out = out.replace(pattern, replacement);
  }
  return out.trim();
}

function isInvalidScriptHallucination(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/[\u00C0-\u024F\u0400-\u04FF\u0370-\u03FF\u4E00-\u9FFF]/.test(trimmed)) {
    return true;
  }
  const hasArabic = /[\u0600-\u06FF]/.test(trimmed);
  if (!hasArabic) {
    return !/[A-Za-z]{3,}/.test(trimmed);
  }
  return false;
}

function cleanAudioMime(rawMime: string): { mime: string; ext: string } {
  const base = rawMime.split(";")[0].trim().toLowerCase();
  if (base.includes("wav")) {
    return { mime: "audio/wav", ext: "wav" };
  }
  if (base.includes("mp4") || base.includes("m4a") || base.includes("aac")) {
    return { mime: "audio/mp4", ext: "m4a" };
  }
  if (base.includes("ogg")) {
    return { mime: "audio/ogg", ext: "ogg" };
  }
  if (base.includes("mpeg") || base.includes("mp3")) {
    return { mime: "audio/mpeg", ext: "mp3" };
  }
  return { mime: "audio/webm", ext: "webm" };
}

export async function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.GROQ_API_KEY?.trim()),
  });
}

async function runWhisperAttempt(
  apiKey: string,
  file: File,
  ext: string,
  model: string,
  withPrompt: boolean
): Promise<{ ok: boolean; text: string; badScript: boolean }> {
  const upstream = new FormData();
  upstream.append("file", file, `voice.${ext}`);
  upstream.append("model", model);
  upstream.append("language", "ar");
  upstream.append("temperature", "0");
  upstream.append("response_format", "json");
  if (withPrompt) {
    upstream.append("prompt", CULINARY_WHISPER_PROMPT);
  }

  const response = await fetch(GROQ_TRANSCRIBE_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: upstream,
    cache: "no-store",
  });

  if (!response.ok) {
    return { ok: false, text: "", badScript: false };
  }

  const data = (await response.json()) as { text?: unknown };
  const rawText = typeof data.text === "string" ? data.text.trim() : "";
  const lower = rawText.toLowerCase();
  const isSilencePhrase =
    !rawText ||
    WHISPER_SILENCE_HALLUCINATIONS.some((phrase) => lower.includes(phrase));

  if (isSilencePhrase) {
    return { ok: true, text: "", badScript: false };
  }

  if (isInvalidScriptHallucination(rawText)) {
    return { ok: true, text: "", badScript: true };
  }

  return { ok: true, text: rawText, badScript: false };
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { fallback: true, reason: "missing_groq_key" },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart body" }, { status: 400 });
  }

  const audioFile = formData.get("file");
  if (!(audioFile instanceof Blob) || audioFile.size < 120) {
    return NextResponse.json({ error: "Audio clip too short" }, { status: 400 });
  }

  if (audioFile.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "Audio clip too large" }, { status: 413 });
  }

  const rawBuffer = await audioFile.arrayBuffer();
  const { mime, ext } = cleanAudioMime(audioFile.type || "audio/webm");
  const cleanFile = new File([rawBuffer], `voice.${ext}`, { type: mime });

  const envModel = process.env.GROQ_WHISPER_MODEL?.trim();
  const modelsToTry = Array.from(
    new Set([
      ...(envModel ? [envModel] : []),
      PRIMARY_WHISPER_MODEL,
      FALLBACK_WHISPER_MODEL,
    ])
  );

  for (const model of modelsToTry) {
    try {
      const attempt1 = await runWhisperAttempt(apiKey, cleanFile, ext, model, true);
      if (!attempt1.ok) continue;

      let rawText = attempt1.text;
      if (attempt1.badScript) {
        const attempt2 = await runWhisperAttempt(apiKey, cleanFile, ext, model, false);
        if (!attempt2.ok || !attempt2.text) continue;
        rawText = attempt2.text;
      }

      if (!rawText) {
        return NextResponse.json({ text: "", model });
      }

      const cleaned = fixCulinaryPhoneticTypos(rawText);
      return NextResponse.json({ text: cleaned, rawText, model });
    } catch {
      continue;
    }
  }

  return NextResponse.json({ text: "" });
}

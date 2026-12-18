import { NextRequest, NextResponse } from "next/server";

const GROQ_TRANSCRIBE_URL =
  "https://api.groq.com/openai/v1/audio/transcriptions";
const DEFAULT_WHISPER_MODEL = "whisper-large-v3-turbo";
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

const CULINARY_WHISPER_PROMPT =
  "قصر البارون Baron Palace مطعم وكافيه. طلبات أكل ومشروبات وأراجيل باللهجة الفلسطينية: فاهيتا، فلافل، منسف، مسخن، شاورما، حمص، متبل، تبولة، فتوش، قلاية بندورة، صفيحة، منقوشة زعتر، بيتزا مارجريتا، بابروني، ساندويش كريسبي، برجر البارون، ريد فلفت، سان سيباستيان، تيراميسو، كنافة، موهيتو، ليمون ونعنع، آيس سبانش لاتيه، ماتشا، أرجيلة تفاحتين، بدي فحم، بدون بصل، بدون مخلل.";

const WHISPER_SILENCE_HALLUCINATIONS = [
  "اشتركوا في القناة",
  "لا تنسوا الاشتراك",
  "شكراً للمشاهدة",
  "شكرا للمشاهدة",
  "ترجمة نانسي قنقر",
  "subtitles by",
  "thank you for watching",
];

export async function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.GROQ_API_KEY?.trim()),
  });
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

  const model = process.env.GROQ_WHISPER_MODEL?.trim() || DEFAULT_WHISPER_MODEL;
  const filename =
    audioFile instanceof File && audioFile.name ? audioFile.name : "voice.webm";

  const upstream = new FormData();
  upstream.append("file", audioFile, filename);
  upstream.append("model", model);
  upstream.append("language", "ar");
  upstream.append("temperature", "0");
  upstream.append("response_format", "json");
  upstream.append("prompt", CULINARY_WHISPER_PROMPT);

  try {
    const response = await fetch(GROQ_TRANSCRIBE_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: upstream,
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { fallback: true, reason: `groq_${response.status}` },
        { status: 502 }
      );
    }

    const data = (await response.json()) as { text?: unknown };
    const rawText = typeof data.text === "string" ? data.text.trim() : "";
    const lower = rawText.toLowerCase();
    const isHallucination =
      !rawText ||
      WHISPER_SILENCE_HALLUCINATIONS.some((phrase) => lower.includes(phrase));

    return NextResponse.json({
      text: isHallucination ? "" : rawText,
    });
  } catch {
    return NextResponse.json(
      { fallback: true, reason: "network_error" },
      { status: 502 }
    );
  }
}

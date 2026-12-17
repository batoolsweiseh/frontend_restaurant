import { NextRequest, NextResponse } from "next/server";

const DEFAULT_VOICE_ID = "pNInz6obpgDQGcFmaJgB";
const DEFAULT_MODEL_ID = "eleven_flash_v2_5";
const MAX_TTS_CHARS = 420;
const MAX_CACHE_ENTRIES = 60;

const audioCache = new Map<string, ArrayBuffer>();

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/[\u2700-\u27BF\u2B50✦✓⚠️]/gu, " ")
    .replace(/\p{Extended_Pictographic}/gu, " ")
    .replace(/[*_`~#]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TTS_CHARS);
}

function setCachedAudio(key: string, buffer: ArrayBuffer) {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey !== undefined) {
      audioCache.delete(oldestKey);
    }
  }
  audioCache.set(key, buffer);
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { fallback: true, reason: "missing_api_key" },
      { status: 503 }
    );
  }

  let body: { text?: unknown } | null = null;
  try {
    body = (await request.json()) as { text?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rawText = typeof body?.text === "string" ? body.text : "";
  const cleanedText = cleanSpeechText(rawText);
  if (!cleanedText) {
    return NextResponse.json({ error: "Empty text" }, { status: 400 });
  }

  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_VOICE_ID;
  const modelId = process.env.ELEVENLABS_MODEL_ID?.trim() || DEFAULT_MODEL_ID;
  const cacheKey = `${voiceId}:${modelId}:${cleanedText}`;

  const cached = audioCache.get(cacheKey);
  if (cached) {
    return new NextResponse(new Uint8Array(cached), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=3600",
        "X-TTS-Cache": "HIT",
      },
    });
  }

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: cleanedText,
          model_id: modelId,
          voice_settings: {
            stability: 0.52,
            similarity_boost: 0.75,
            style: 0.2,
            use_speaker_boost: true,
          },
        }),
        cache: "no-store",
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        { fallback: true, reason: `elevenlabs_${response.status}` },
        { status: 502 }
      );
    }

    const audioBuffer = await response.arrayBuffer();
    if (audioBuffer.byteLength === 0) {
      return NextResponse.json(
        { fallback: true, reason: "empty_audio" },
        { status: 502 }
      );
    }

    setCachedAudio(cacheKey, audioBuffer);

    return new NextResponse(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=3600",
        "X-TTS-Cache": "MISS",
      },
    });
  } catch {
    return NextResponse.json(
      { fallback: true, reason: "network_error" },
      { status: 502 }
    );
  }
}

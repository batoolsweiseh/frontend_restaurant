"use client";

const MAX_CLIENT_AUDIO_CACHE = 40;
const audioUrlCache = new Map<string, string>();
let elevenLabsTemporarilyUnavailable = false;

function rememberAudioUrl(text: string, objectUrl: string) {
  if (audioUrlCache.has(text)) {
    const existing = audioUrlCache.get(text);
    if (existing && existing !== objectUrl) {
      URL.revokeObjectURL(existing);
    }
    audioUrlCache.delete(text);
  } else if (audioUrlCache.size >= MAX_CLIENT_AUDIO_CACHE) {
    const oldest = audioUrlCache.entries().next().value;
    if (oldest) {
      URL.revokeObjectURL(oldest[1]);
      audioUrlCache.delete(oldest[0]);
    }
  }
  audioUrlCache.set(text, objectUrl);
}

/**
 * Fetches MP3 speech audio from the server ElevenLabs route and caches the Blob URL in memory.
 * Returns null cleanly when ElevenLabs is unconfigured, rate-limited, or unreachable so the UI falls back to Web Speech.
 */
export async function fetchTtsAudioUrl(rawText: string): Promise<string | null> {
  const normalized = rawText.replace(/\s+/g, " ").trim();
  if (!normalized || typeof window === "undefined") {
    return null;
  }

  const cached = audioUrlCache.get(normalized);
  if (cached) {
    return cached;
  }

  if (elevenLabsTemporarilyUnavailable) {
    return null;
  }

  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: normalized }),
    });

    if (response.status === 503) {
      elevenLabsTemporarilyUnavailable = true;
      return null;
    }

    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("audio")) {
      return null;
    }

    const blob = await response.blob();
    if (blob.size === 0) {
      return null;
    }

    const objectUrl = URL.createObjectURL(blob);
    rememberAudioUrl(normalized, objectUrl);
    return objectUrl;
  } catch {
    return null;
  }
}

let groqTranscribeConfirmed = false;

/**
 * Checks whether Groq Whisper transcription is configured on the server.
 */
export async function checkServerTranscriptionAvailable(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (groqTranscribeConfirmed) {
    return true;
  }
  try {
    const res = await fetch("/api/transcribe", { cache: "no-store" });
    if (!res.ok) {
      return false;
    }
    const data = (await res.json()) as { configured?: boolean };
    if (data.configured) {
      groqTranscribeConfirmed = true;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function cleanMimeAndExt(mimeType: string): { mime: string; ext: string } {
  const base = mimeType.split(";")[0].trim().toLowerCase();
  if (base.includes("mp4") || base.includes("m4a") || base.includes("aac")) {
    return { mime: "audio/mp4", ext: "m4a" };
  }
  if (base.includes("ogg")) return { mime: "audio/ogg", ext: "ogg" };
  if (base.includes("wav")) return { mime: "audio/wav", ext: "wav" };
  if (base.includes("mpeg") || base.includes("mp3")) {
    return { mime: "audio/mpeg", ext: "mp3" };
  }
  return { mime: "audio/webm", ext: "webm" };
}

/**
 * Uploads a recorded voice clip to Groq Whisper (`POST /api/transcribe`) and returns the transcribed Arabic/English text.
 */
export async function transcribeVoiceAudio(
  audioBlob: Blob
): Promise<{ text: string; unavailable?: boolean }> {
  if (typeof window === "undefined" || audioBlob.size < 120) {
    return { text: "" };
  }

  try {
    const { mime, ext } = cleanMimeAndExt(audioBlob.type || "audio/webm");
    const uploadBlob =
      audioBlob.type === mime
        ? audioBlob
        : new Blob([audioBlob], { type: mime });
    const form = new FormData();
    form.append("file", uploadBlob, `voice.${ext}`);

    const res = await fetch("/api/transcribe", {
      method: "POST",
      body: form,
    });

    if (res.status === 503 || !res.ok) {
      return { text: "", unavailable: true };
    }

    const data = (await res.json()) as { text?: string; fallback?: boolean };
    if (data.fallback) {
      return { text: "", unavailable: true };
    }

    return { text: (data.text ?? "").trim() };
  } catch {
    return { text: "", unavailable: true };
  }
}


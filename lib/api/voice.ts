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

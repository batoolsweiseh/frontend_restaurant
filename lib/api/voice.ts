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

function encodeNormalizedWav(samples: Float32Array, sampleRate: number): Blob {
  // Skip the first 60ms so a button click does not skew speech normalization
  const skipSamples = Math.min(samples.length, Math.floor(sampleRate * 0.06));
  const magnitudes: number[] = [];
  const stride = Math.max(1, Math.floor((samples.length - skipSamples) / 4000));
  for (let i = skipSamples; i < samples.length; i += stride) {
    magnitudes.push(Math.abs(samples[i]));
  }
  magnitudes.sort((a, b) => a - b);
  const speechPeak =
    magnitudes.length > 0
      ? magnitudes[Math.min(magnitudes.length - 1, Math.floor(magnitudes.length * 0.99))]
      : 0;

  // Boost quiet laptop/mobile microphones so Whisper clearly hears Arabic speech
  const gain =
    speechPeak > 0.0015 && speechPeak < 0.72
      ? Math.min(16, 0.88 / speechPeak)
      : 1;

  // Add 220ms of silence padding before and after speech so Whisper never clips edge syllables
  const padSamples = Math.floor(sampleRate * 0.22);
  const totalSamples = samples.length + padSamples * 2;
  const dataByteLength = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataByteLength, true);

  let offset = 44 + padSamples * 2;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] * gain));
    view.setInt16(
      offset,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true
    );
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * Decodes browser MediaRecorder audio into clean 16kHz mono volume-normalized PCM WAV
 * so Whisper gets crisp audio without WebM/Opus or MP4 container quirks.
 */
async function convertToNormalizedWav(blob: Blob): Promise<Blob> {
  if (typeof window === "undefined") return blob;
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx || typeof OfflineAudioContext === "undefined") {
    return blob;
  }

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const rawBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(rawBuffer.slice(0));
    const targetRate = 16000;
    const targetLength = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, targetLength, targetRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    return encodeNormalizedWav(rendered.getChannelData(0), targetRate);
  } catch {
    return blob;
  } finally {
    if (ctx) {
      void ctx.close().catch(() => {
        // Ignore decode AudioContext close errors
      });
    }
  }
}

/**
 * Uploads a recorded voice clip to Groq Whisper (`POST /api/transcribe`) and returns the transcribed Arabic/English text.
 */
export async function transcribeVoiceAudio(
  audioBlob: Blob
): Promise<{ text: string; rawText?: string; unavailable?: boolean }> {
  if (typeof window === "undefined" || audioBlob.size < 120) {
    return { text: "" };
  }

  try {
    const preparedBlob = await convertToNormalizedWav(audioBlob);
    const { mime, ext } = cleanMimeAndExt(preparedBlob.type || "audio/webm");
    const uploadBlob =
      preparedBlob.type === mime
        ? preparedBlob
        : new Blob([preparedBlob], { type: mime });
    const form = new FormData();
    form.append("file", uploadBlob, `voice.${ext}`);

    const res = await fetch("/api/transcribe", {
      method: "POST",
      body: form,
    });

    if (res.status === 503 || !res.ok) {
      return { text: "", unavailable: true };
    }

    const data = (await res.json()) as {
      text?: string;
      rawText?: string;
      fallback?: boolean;
    };
    if (data.fallback) {
      return { text: "", unavailable: true };
    }

    return {
      text: (data.text ?? "").trim(),
      rawText: (data.rawText ?? "").trim() || undefined,
    };
  } catch {
    return { text: "", unavailable: true };
  }
}


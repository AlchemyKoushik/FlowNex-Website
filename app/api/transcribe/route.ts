import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "@/lib/flow/rate-limit";
import { ALLOWED_AUDIO_MIME_TYPES, MAX_AUDIO_BYTES, normalizeMimeType } from "@/lib/flow/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Turns a /schedule voice note into text with FlowNex's own Whisper service (infra/coolify/flownex-whisper.compose.yml).
// The audio is not stored here: it is only kept if the visitor submits the booking.
export async function POST(request: Request) {
  if (!rateLimit(`transcribe:${clientIp(request)}`, 10, 10 * 60_000)) {
    return NextResponse.json(
      { success: false, error: "rate_limited", message: "Too many voice notes. Please wait a few minutes or type it out." },
      { status: 429 },
    );
  }

  const whisperUrl = process.env.FLOWNEX_WHISPER_URL;
  if (!whisperUrl) {
    return NextResponse.json(
      { success: false, error: "not_configured", message: "Transcription isn't set up." },
      { status: 503 },
    );
  }

  const formData = await request.formData().catch(() => null);
  const audio = formData?.get("audio");
  if (!(audio instanceof File) || audio.size === 0) {
    return NextResponse.json({ success: false, error: "validation_error", message: "No audio received." }, { status: 400 });
  }
  if (!ALLOWED_AUDIO_MIME_TYPES.has(normalizeMimeType(audio.type || ""))) {
    return NextResponse.json({ success: false, error: "unsupported_media_type", message: "Unsupported audio type." }, { status: 415 });
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ success: false, error: "payload_too_large", message: "The voice note is too long." }, { status: 413 });
  }

  try {
    const body = new FormData();
    body.append("file", audio, audio.name || "voice-note.webm");
    body.append("model", "whisper-1");
    body.append("response_format", "json");

    const res = await fetch(`${whisperUrl.replace(/\/$/, "")}/v1/audio/transcriptions`, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) throw new Error(`Whisper returned HTTP ${res.status}`);
    const result = (await res.json()) as { text?: string };

    return NextResponse.json({ success: true, text: (result.text || "").trim() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure.";
    console.error("[FlowNex transcribe] failed", { message });
    return NextResponse.json(
      { success: false, error: "transcription_failed", message: "We couldn't turn that into text." },
      { status: 502 },
    );
  }
}

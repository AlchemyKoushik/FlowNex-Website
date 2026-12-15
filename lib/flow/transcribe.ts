// Turns a voice note into text with FlowNex's own Whisper service (infra/coolify/flownex-whisper.compose.yml).
// Returns null when Whisper isn't configured or fails; callers carry on without a transcript.
export async function transcribeVoiceNote(recording: File): Promise<string | null> {
  const whisperUrl = process.env.FLOWNEX_WHISPER_URL;
  if (!whisperUrl) return null;

  try {
    const body = new FormData();
    body.append("file", recording, recording.name || "voice-note.webm");
    body.append("model", "whisper-1");
    body.append("response_format", "json");

    const res = await fetch(`${whisperUrl.replace(/\/$/, "")}/v1/audio/transcriptions`, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(10 * 60_000),
    });
    if (!res.ok) throw new Error(`Whisper returned HTTP ${res.status}`);
    const result = (await res.json()) as { text?: string };
    return (result.text || "").trim() || null;
  } catch (error) {
    console.error("[FlowNex transcribe] failed", { message: error instanceof Error ? error.message : String(error) });
    return null;
  }
}

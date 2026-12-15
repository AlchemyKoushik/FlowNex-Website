import { transcribeVoiceNote } from "./transcribe";
import { ValidMeetingRequest } from "./validation";

// After a booking succeeds: transcribe the voice note (if any), then send the lead to the n8n
// "FlowNex - Lead Log" workflow, which stores the recording in Nextcloud and adds a row to the leads sheet.
// Runs in the background: the visitor's response never waits for it, and a failure only gets logged.
export function logLeadInBackground(request: ValidMeetingRequest, meeting: MeetingOutcome): void {
  void logLead(request, meeting).catch((error) => {
    console.error("[FlowNex lead-log] failed", {
      leadId: request.leadId,
      message: error instanceof Error ? error.message : String(error),
    });
  });
}

interface MeetingOutcome {
  meetingLink: string | null;
  invitationStatus: string;
}

async function logLead(request: ValidMeetingRequest, meeting: MeetingOutcome): Promise<void> {
  const webhookUrl = process.env.FLOWNEX_N8N_LEAD_LOG_URL;
  if (!webhookUrl) return;

  const recording = request.voiceRecording;
  const transcript = recording ? await transcribeVoiceNote(recording) : null;

  const formData = new FormData();
  formData.set("leadId", request.leadId);
  formData.set("name", request.name);
  formData.set("email", request.email);
  formData.set("preferredDate", request.preferredDate);
  formData.set("preferredTime", request.preferredTime);
  formData.set("timezone", request.timezone);
  formData.set("startUtc", request.slot.startUtc);
  formData.set("endUtc", request.slot.endUtc);
  formData.set("problemType", recording ? "Voice" : "Text");
  formData.set("problem", recording ? transcript || "(couldn't transcribe: listen to the voice note)" : request.problem);
  formData.set("meetingLink", meeting.meetingLink || "");
  formData.set("invitationStatus", meeting.invitationStatus);
  if (recording) formData.set("voiceRecording", recording, `${request.leadId}.webm`);

  const headers = new Headers();
  if (process.env.FLOWNEX_N8N_WEBHOOK_SECRET) {
    headers.set("x-flownex-webhook-secret", process.env.FLOWNEX_N8N_WEBHOOK_SECRET);
  }

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers,
    body: formData,
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`n8n lead-log returned HTTP ${res.status}`);
}

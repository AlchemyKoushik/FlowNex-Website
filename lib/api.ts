export interface MeetingRequestPayload {
  name: string;
  email: string;
  preferredDate: string;
  preferredTime: string;
  timezone: string;
  problem: string;
  website?: string;
  voiceRecording?: Blob | null;
}

export interface MeetingRequestResponse {
  success: boolean;
  error?: string;
  leadId?: string;
  meetingLink?: string | null;
  hosts?: string[];
  status?: string;
  message?: string;
  processingStatus?: string;
  meetingStatus?: string;
  invitationStatus?: string;
  duplicate?: boolean;
  warnings?: string[];
  details?: Record<string, string>;
}

export interface AvailabilityRequestPayload {
  date: string;
  time: string;
  timezone: string;
}

export interface AlternativeSlot {
  time: string;
  label: string;
  hosts: string[];
  startIST: string;
}

export interface AvailabilityResponse {
  success: boolean;
  available: boolean;
  hosts?: string[];
  message?: string;
  alternativeDetails?: AlternativeSlot[];
  requested?: {
    startUtc: string;
    endUtc: string;
    startIST: string;
    endIST: string;
  };
  alternatives?: string[];
}

export async function checkAvailability(
  payload: AvailabilityRequestPayload
): Promise<AvailabilityResponse> {
  const res = await fetch("/api/availability", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const response = await res.json().catch(() => ({
    success: false,
    available: false,
    message: "The backend returned a non-JSON response.",
  }));

  if (!res.ok && !response?.success) {
    return response;
  }

  return response;
}

export async function submitMeetingRequest(
  payload: MeetingRequestPayload
): Promise<MeetingRequestResponse> {
  const formData = new FormData();

  formData.append("name", payload.name);
  formData.append("email", payload.email);
  formData.append("preferredDate", payload.preferredDate);
  formData.append("preferredTime", payload.preferredTime);
  formData.append("timezone", payload.timezone);
  formData.append("problem", payload.problem);
  formData.append("website", payload.website || "");

  if (payload.voiceRecording) {
    formData.append("voiceRecording", payload.voiceRecording, "recording.webm");
  }

  const res = await fetch("/api/meeting-request", {
    method: "POST",
    body: formData,
  });

  const response = await res.json().catch(() => ({
    success: false,
    message: "The backend returned a non-JSON response.",
  }));

  if (!res.ok && !response?.success) {
    return response;
  }

  return response;
}

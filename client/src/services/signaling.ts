import { SIGNALING_URL } from "../constants/config";
import type { SignalingAnswer } from "../types/voice";

export async function sendOfferToServer(
  localDescription: RTCSessionDescription | null
): Promise<SignalingAnswer> {
  const response = await fetch(SIGNALING_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sdp: localDescription?.sdp,
      type: localDescription?.type,
    }),
  });

  if (!response.ok) {
    throw new Error(`Signaling failed with status ${response.status}`);
  }

  const data: SignalingAnswer = await response.json();

  if (!data.answer?.sdp || !data.answer?.type) {
    throw new Error("Invalid SDP answer from server.");
  }

  return data;
}
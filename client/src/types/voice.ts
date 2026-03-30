export type Status =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "failed"
  | "closed"
  | "error";

export type MicPermission = "unknown" | "granted" | "denied";

export type SignalingAnswer = {
  answer: {
    sdp: string;
    type: RTCSdpType;
  };
};
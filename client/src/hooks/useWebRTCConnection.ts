import { useEffect, useRef, useState } from "react";
import { sendOfferToServer } from "../services/signaling";
import type { MicPermission, Status } from "../types/voice";
import { waitForIceGatheringComplete } from "../utils/webrtc";

type ServerMessage =
  | { type: "transcript"; text: string }
  | { type: "response"; response: string; prompt?: string }
  | { type: "pong"; message: string }
  | { type: "error"; message: string }
  | { type: "status"; message: string }
  | { type: "audio"; data: string; format?: string }
  | { type: string; [key: string]: unknown };

type UseWebRTCConnectionParams = {
  onServerMessage?: (data: ServerMessage, raw: string) => void;
  onLog?: (message: string) => void;
};

type UseWebRTCConnectionReturn = {
  status: Status;
  isSpeaking: boolean;
  micPermission: MicPermission;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  connect: () => Promise<void>;
  disconnect: () => void;
  startSpeaking: () => void;
  stopSpeaking: () => void;
};

export function useWebRTCConnection({
  onServerMessage,
  onLog,
}: UseWebRTCConnectionParams = {}): UseWebRTCConnectionReturn {
  const [status, setStatus] = useState<Status>("idle");
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [micPermission, setMicPermission] = useState<MicPermission>("unknown");

  const peerRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const channelRef = useRef<RTCDataChannel | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioQueueRef = useRef<string[]>([]);
  const isAudioPlayingRef = useRef<boolean>(false);

  function log(message: string): void {
    onLog?.(message);
  }

  function enqueueAudio(base64Audio: string): void {
    audioQueueRef.current.push(base64Audio);
    void playNextAudio();
  }

  async function playNextAudio(): Promise<void> {
    if (isAudioPlayingRef.current) {
      return;
    }

    const nextAudio = audioQueueRef.current.shift();
    if (!nextAudio) {
      return;
    }

    if (!ttsAudioRef.current) {
      ttsAudioRef.current = new Audio();
    }

    isAudioPlayingRef.current = true;
    ttsAudioRef.current.src = `data:audio/mpeg;base64,${nextAudio}`;

    try {
      await ttsAudioRef.current.play();
      log("Playing AI voice response...");
    } catch (error) {
      console.error("Audio play failed:", error);
      log("Audio playback failed.");
      isAudioPlayingRef.current = false;
      void playNextAudio();
    }
  }

  async function requestMicrophone(): Promise<MediaStream> {
    try {
      log("Requesting microphone permission...");

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });

      streamRef.current = stream;
      setMicPermission("granted");
      log("Microphone permission granted.");

      return stream;
    } catch (error) {
      console.error(error);
      setMicPermission("denied");
      log("Microphone permission denied.");
      throw error;
    }
  }

  async function connect(): Promise<void> {
    if (peerRef.current) {
      log("Already connected or connecting.");
      return;
    }

    try {
      setStatus("connecting");
      log("Starting WebRTC connection...");

      const stream = await requestMicrophone();

      const peer = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });

      peerRef.current = peer;

      const channel = peer.createDataChannel("chat");
      channelRef.current = channel;

      channel.onopen = () => {
        log("DataChannel opened.");

        channel.send(
          JSON.stringify({
            type: "ping",
            message: "hello from client",
          })
        );
      };

      channel.onmessage = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data) as ServerMessage;

          if (data.type === "transcript" && typeof data.text === "string") {
            onServerMessage?.(data, event.data);
            return;
          }

          if (data.type === "response" && typeof data.response === "string") {
            onServerMessage?.(data, event.data);
            return;
          }

          if (data.type === "audio" && typeof data.data === "string") {
            enqueueAudio(data.data);
            return;
          }

          onServerMessage?.(data, event.data);
        } catch {
          onLog?.(`Server message: ${event.data}`);
        }
      };

      channel.onclose = () => {
        log("DataChannel closed.");
      };

      channel.onerror = (error) => {
        console.error(error);
        log("DataChannel error.");
      };

      stream.getTracks().forEach((track: MediaStreamTrack) => {
        peer.addTrack(track, stream);
      });

      peer.ontrack = (event: RTCTrackEvent) => {
        log("Received remote audio track.");

        if (audioRef.current) {
          audioRef.current.srcObject = event.streams[0];
        }
      };

      peer.onconnectionstatechange = () => {
        const state = peer.connectionState;

        if (
          state === "connected" ||
          state === "connecting" ||
          state === "disconnected" ||
          state === "failed" ||
          state === "closed"
        ) {
          setStatus(state);
        }

        log(`Connection state: ${state}`);

        if (
          state === "failed" ||
          state === "disconnected" ||
          state === "closed"
        ) {
          cleanup();
        }
      };

      peer.oniceconnectionstatechange = () => {
        log(`ICE state: ${peer.iceConnectionState}`);
      };

      const offer = await peer.createOffer({
        offerToReceiveAudio: true,
      });

      await peer.setLocalDescription(offer);
      log("Local offer created.");

      await waitForIceGatheringComplete(peer);
      log("Sending offer to AI server...");

      const data = await sendOfferToServer(peer.localDescription);

      await peer.setRemoteDescription(new RTCSessionDescription(data.answer));
      setStatus("connected");
      log("WebRTC connected.");
    } catch (error: unknown) {
      console.error(error);

      const message =
        error instanceof Error ? error.message : "Unknown error";

      log(`Connect error: ${message}`);
      setStatus("error");
      cleanup();
    }
  }

  function disconnect(): void {
    log("Disconnecting...");
    cleanup();
    setStatus("idle");
    setIsSpeaking(false);
  }

  function startSpeaking(): void {
    const stream = streamRef.current;

    if (!stream) {
      log("Cannot start speaking: microphone stream not available.");
      return;
    }

    stream.getAudioTracks().forEach((track: MediaStreamTrack) => {
      track.enabled = true;
    });

    setIsSpeaking(true);
    log("Microphone enabled.");
  }

  function stopSpeaking(): void {
    const stream = streamRef.current;
    console.log("Stopping speaking, stream:", stream);

    if (!stream) {
      log("Cannot stop speaking: microphone stream not available.");
      return;
    }

    stream.getAudioTracks().forEach((track: MediaStreamTrack) => {
      track.enabled = false;
    });

    setIsSpeaking(false);
    log("Microphone muted.");
  }

  function cleanup(): void {
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause();
      ttsAudioRef.current.src = "";
      ttsAudioRef.current.onended = null;
      ttsAudioRef.current = null;
    }

    audioQueueRef.current = [];
    isAudioPlayingRef.current = false;

    if (channelRef.current) {
      channelRef.current.onopen = null;
      channelRef.current.onmessage = null;
      channelRef.current.onclose = null;
      channelRef.current.onerror = null;
      channelRef.current = null;
    }

    if (peerRef.current) {
      peerRef.current.ontrack = null;
      peerRef.current.onconnectionstatechange = null;
      peerRef.current.oniceconnectionstatechange = null;
      peerRef.current.close();
      peerRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track: MediaStreamTrack) => {
        track.stop();
      });
      streamRef.current = null;
    }

    if (audioRef.current) {
      audioRef.current.srcObject = null;
    }
  }

  useEffect(() => {
    if (!ttsAudioRef.current) {
      ttsAudioRef.current = new Audio();
    }

    const audio = ttsAudioRef.current;

    audio.onended = () => {
      isAudioPlayingRef.current = false;
      void playNextAudio();
    };

    return () => {
      cleanup();
    };
  }, []);

  return {
    status,
    isSpeaking,
    micPermission,
    audioRef,
    connect,
    disconnect,
    startSpeaking,
    stopSpeaking,
  };
}
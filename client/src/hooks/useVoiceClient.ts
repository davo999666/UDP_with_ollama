import { useState } from "react";
import { useWebRTCConnection } from "./useWebRTCConnection";
import type { MicPermission, Status } from "../types/voice";

type VoiceMessage = {
  role: "user" | "assistant";
  text: string;
};

type UseVoiceClientReturn = {
  status: Status;
  isSpeaking: boolean;
  micPermission: MicPermission;
  logs: string[];
  transcript: string;
  response: string;
  messages: VoiceMessage[];
  audioRef: React.RefObject<HTMLAudioElement | null>;
  connect: () => Promise<void>;
  disconnect: () => void;
  startSpeaking: () => void;
  stopSpeaking: () => void;
};

export function useVoiceClient(): UseVoiceClientReturn {
  const [logs, setLogs] = useState<string[]>([]);
  const [transcript, setTranscript] = useState<string>("");
  const [response, setResponse] = useState<string>("");
  const [messages, setMessages] = useState<VoiceMessage[]>([]);

  function addLog(message: string): void {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [`[${time}] ${message}`, ...prev].slice(0, 50));
  }

  const {
    status,
    isSpeaking,
    micPermission,
    audioRef,
    connect,
    disconnect,
    startSpeaking,
    stopSpeaking,
  } = useWebRTCConnection({
    onLog: addLog,
    onServerMessage: (data, raw) => {
      if (data.type === "transcript" && typeof data.text === "string") {
        const text = data.text;

        setTranscript(text);
        setMessages((prev) => [...prev, { role: "user", text }]);
        addLog(`Transcript: ${text}`);
        return;
      }

      if (data.type === "response" && typeof data.response === "string") {
        const text = data.response;

        setResponse(text);
        setMessages((prev) => [...prev, { role: "assistant", text }]);
        addLog(`Ollama: ${text}`);
        return;
      }

      if (data.type === "pong" && typeof data.message === "string") {
        addLog(`Server: ${data.message}`);
        return;
      }

      if (data.type === "status" && typeof data.message === "string") {
        addLog(`Status: ${data.message}`);
        return;
      }

      if (data.type === "error" && typeof data.message === "string") {
        addLog(`Error: ${data.message}`);
        return;
      }

      addLog(`Server message: ${raw}`);
    },
  });

  return {
    status,
    isSpeaking,
    micPermission,
    logs,
    transcript,
    response,
    messages,
    audioRef,
    connect,
    disconnect,
    startSpeaking,
    stopSpeaking,
  };
}
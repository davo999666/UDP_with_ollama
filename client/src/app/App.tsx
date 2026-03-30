import ConnectionCard from "../components/ConnectionCard";
import ControlButtons from "../components/ControlButtons";
import LogPanel from "../components/LogPanel";
import PermissionCard from "../components/PermissionCard";
import SpeakingCard from "../components/SpeakingCard";
import { useVoiceClient } from "../hooks/useVoiceClient";

export default function App() {
  const {
    status,
    isSpeaking,
    transcript,
    response,
    messages,
    logs,
    micPermission,
    audioRef,
    connect,
    disconnect,
    startSpeaking,
    stopSpeaking,
  } = useVoiceClient();

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h1 className="text-2xl font-semibold text-slate-900">
          AI Voice Client
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          Minimal React + WebRTC client for real-time voice with an AI server.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <ConnectionCard status={status} />
          <PermissionCard micPermission={micPermission} />
        </div>

        <ControlButtons
          onConnect={connect}
          onDisconnect={disconnect}
          onStartSpeaking={startSpeaking}
          onStopSpeaking={stopSpeaking}
        />

        <div className="mt-4">
          <SpeakingCard isSpeaking={isSpeaking} />
        </div>

        <div className="mt-6 grid gap-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h2 className="text-sm font-semibold text-slate-700">
              Latest Transcript
            </h2>
            <p className="mt-2 text-sm text-slate-900">
              {transcript || "No transcript yet"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h2 className="text-sm font-semibold text-slate-700">
              Latest AI Response
            </h2>
            <p className="mt-2 text-sm text-slate-900">
              {response || "No response yet"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h2 className="text-sm font-semibold text-slate-700">
              Conversation
            </h2>

            <div className="mt-3 space-y-3">
              {messages.length === 0 ? (
                <p className="text-sm text-slate-500">No messages yet</p>
              ) : (
                messages.map((message, index) => (
                  <div
                    key={index}
                    className={`rounded-lg p-3 text-sm ${
                      message.role === "user"
                        ? "bg-blue-50 text-blue-900"
                        : "bg-emerald-50 text-emerald-900"
                    }`}
                  >
                    <span className="font-semibold">
                      {message.role === "user" ? "You" : "AI"}:
                    </span>{" "}
                    {message.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="mt-6">
          <LogPanel logs={logs} />
        </div>

        <audio ref={audioRef} autoPlay playsInline className="hidden" />
      </div>
    </div>
  );
}
type Props = {
  onConnect: () => void;
  onDisconnect: () => void;
  onStartSpeaking: () => void;
  onStopSpeaking: () => void;
};

export default function ControlButtons({
  onConnect,
  onDisconnect,
  onStartSpeaking,
  onStopSpeaking,
}: Props) {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      <button
        onClick={onConnect}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
      >
        Connect
      </button>

      <button
        onClick={onDisconnect}
        className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-300"
      >
        Disconnect
      </button>

      <button
        onClick={onStartSpeaking}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500"
      >
        Start Speaking
      </button>

      <button
        onClick={onStopSpeaking}
        className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-500"
      >
        Stop Speaking
      </button>
    </div>
  );
}
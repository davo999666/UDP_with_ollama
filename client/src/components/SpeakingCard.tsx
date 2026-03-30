type Props = {
  isSpeaking: boolean;
};

export default function SpeakingCard({ isSpeaking }: Props) {
  return (
    <div className="mt-6 rounded-xl border border-slate-200 p-4">
      <p className="text-sm font-medium text-slate-700">Speaking state</p>
      <p className="mt-2 text-base text-slate-900">
        {isSpeaking ? "Microphone is live" : "Microphone is muted"}
      </p>
    </div>
  );
}
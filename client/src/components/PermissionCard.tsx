import type { MicPermission } from "../types/voice";

type Props = {
  micPermission: MicPermission;
};

export default function PermissionCard({ micPermission }: Props) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <p className="text-sm font-medium text-slate-700">
        Microphone permission
      </p>
      <p className="mt-2 text-lg font-semibold text-slate-900">
        {micPermission}
      </p>
    </div>
  );
}
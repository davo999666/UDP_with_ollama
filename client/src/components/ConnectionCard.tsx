import type { Status } from "../types/voice";

type Props = {
  status: Status;
};

export default function ConnectionCard({ status }: Props) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <p className="text-sm font-medium text-slate-700">Connection status</p>
      <p className="mt-2 text-lg font-semibold text-slate-900">{status}</p>
    </div>
  );
}
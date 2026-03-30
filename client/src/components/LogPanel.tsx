type Props = {
  logs: string[];
};

export default function LogPanel({ logs }: Props) {
  return (
    <div className="mt-6 rounded-xl border border-slate-200 p-4">
      <p className="text-sm font-medium text-slate-700">Log</p>

      <div className="mt-3 max-h-72 overflow-y-auto rounded-lg bg-slate-50 p-3">
        {logs.length === 0 ? (
          <p className="text-sm text-slate-500">No messages yet.</p>
        ) : (
          <ul className="space-y-2 text-sm text-slate-700">
            {logs.map((log, index) => (
              <li key={`${log}-${index}`} className="break-words">
                {log}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
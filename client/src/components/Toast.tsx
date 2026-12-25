import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'ok' | 'info' | 'bad';
}

export function ToastStack({ items, dismiss }: { items: ToastItem[]; dismiss: (id: number) => void }) {
  if (!items.length) return null;
  return (
    <div aria-live="polite" className="no-print fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          className={`flex items-start gap-2.5 rounded-xl border bg-white px-4 py-3 text-sm shadow-lg ${
            item.tone === 'bad'
              ? 'border-rose-200 text-rose-900'
              : item.tone === 'ok'
                ? 'border-teal-200 text-slate-900'
                : 'border-slate-200 text-slate-900'
          }`}
        >
          {item.tone === 'bad' ? (
            <TriangleAlert size={17} className="mt-0.5 shrink-0 text-tulip" />
          ) : item.tone === 'ok' ? (
            <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-cobalt" />
          ) : (
            <Info size={17} className="mt-0.5 shrink-0 text-amber-600" />
          )}
          <span className="flex-1 font-medium">{item.message}</span>
          <button type="button" onClick={() => dismiss(item.id)} aria-label="Dismiss" className="text-slate-400 hover:text-slate-700">
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useEditor } from '../store';

export function Toasts() {
  const toasts = useEditor((s) => s.toasts);
  const dismiss = useEditor((s) => s.dismiss);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.kind === 'error' ? CircleAlert : t.kind === 'ok' ? CircleCheck : Info;
        return (
          <div key={t.id} className={`toast ${t.kind}`}>
            <Icon size={16} strokeWidth={1.75} />
            <span>{t.text}</span>
            <button className="btn icon" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
              <X size={14} strokeWidth={1.5} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

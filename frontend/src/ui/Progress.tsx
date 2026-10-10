import { Check } from 'lucide-react';
import type { ProgressStep } from '../store';

/** Real progress: the steps of the job, the current one animated. No made-up percentages. */
export function ProgressSteps({ steps, percent }: { steps: ProgressStep[]; percent?: number }) {
  const done = steps.every((s) => s.state === 'done');
  return (
    <div className="progress" role="status" aria-live="polite">
      <div className={`progress-bar${done ? ' done' : percent === undefined ? ' busy' : ''}`}>
        <span style={percent !== undefined && !done ? { width: `${Math.max(4, percent)}%` } : undefined} />
      </div>
      <ol className="progress-steps">
        {steps.map((s) => (
          <li key={s.id} className={s.state}>
            <span className="progress-dot">{s.state === 'done' ? <Check size={11} strokeWidth={3} /> : s.state === 'active' ? <span className="spin" /> : null}</span>
            {s.label}
          </li>
        ))}
      </ol>
    </div>
  );
}

// Talks to /api/feedback, which turns a report into a GitHub issue on the server.

export interface FeedbackConfig {
  enabled: boolean;
  apps: Record<string, { public: boolean; email: boolean }>;
}

export interface FeedbackReport {
  type: string;
  app: string;
  feature: string;
  title: string;
  description: string;
  email: string;
  page: string;
  browser: string;
  /** Honeypot: people never see this field, so it stays empty. */
  website: string;
  /** Milliseconds between the form showing and sending. */
  elapsed: number;
}

export async function loadFeedbackConfig(): Promise<FeedbackConfig | null> {
  try {
    const r = await fetch('/api/feedback', { headers: { Accept: 'application/json' } });
    if (!r.ok) return null;
    return (await r.json()) as FeedbackConfig;
  } catch {
    return null;
  }
}

export type SendResult = { ok: true; number?: number } | { ok: false; error: string };

export async function sendFeedback(report: FeedbackReport): Promise<SendResult> {
  try {
    const r = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(report),
    });
    const body = (await r.json().catch(() => ({}))) as { ok?: boolean; number?: number; error?: string };
    if (r.ok && body.ok) return { ok: true, number: body.number };
    if (r.status === 429) return { ok: false, error: body.error || 'Too many reports from here. Please try again later.' };
    return { ok: false, error: body.error || 'Your report couldn’t be sent. Please try again in a few minutes.' };
  } catch {
    return { ok: false, error: 'You seem to be offline. Check your connection and try again.' };
  }
}

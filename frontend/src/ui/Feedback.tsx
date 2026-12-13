import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bug, CircleCheck, Lightbulb, LifeBuoy, MessageSquare } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { APPS, KINDS, appById, featuresOf, kindById } from '../feedback/catalog';
import type { FeedbackKind, FeedbackType } from '../feedback/catalog';
import { loadFeedbackConfig, sendFeedback } from '../feedback/api';
import type { FeedbackConfig } from '../feedback/api';
import { BRAND, SITE_URL } from '../seo/pages';
import { applyHead, footerHtml } from '../seo/render';
import { Logo } from './Home';
import './feedback.css';

const ICONS: Record<FeedbackType, LucideIcon> = { bug: Bug, support: LifeBuoy, feature: Lightbulb, other: MessageSquare };
const SEND_LABEL: Record<FeedbackType, string> = { bug: 'Send report', support: 'Send question', feature: 'Send request', other: 'Send' };
const CONTACT = (import.meta.env?.VITE_CONTACT_EMAIL as string | undefined) || 'hello@vexellab.com';

const TITLE_MIN = 6;
const TITLE_MAX = 120;
const TEXT_MIN = 20;
const TEXT_MAX = 5000;

function headFor(kind: FeedbackKind) {
  return {
    title: `${kind.h1} | ${BRAND}`,
    description: kind.lead,
    canonical: `${SITE_URL}/${kind.slug}`,
    jsonLd: [],
  };
}

/** The page someone came from on this site, for "Page:" in the report. */
function cameFrom(params: URLSearchParams): string {
  const from = params.get('from');
  if (from && from.startsWith('/')) return from.slice(0, 120);
  try {
    const ref = document.referrer ? new URL(document.referrer) : null;
    if (ref && ref.host === location.host && !KINDS.some((k) => ref.pathname === `/${k.slug}`)) return ref.pathname.slice(0, 120);
  } catch {
    /* no referrer */
  }
  return '';
}

/** Report a problem (/report), get help (/support), request a feature (/request), other feedback (/feedback). */
export function Feedback({ initial }: { initial: FeedbackType }) {
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const [kind, setKind] = useState<FeedbackType>(initial);
  const [appId, setAppId] = useState(() => appById(params.get('app'))?.id ?? APPS[0].id);
  const app = appById(appId)!;
  const [feature, setFeature] = useState(() => {
    const f = params.get('feature');
    return f && featuresOf(app).some((x) => x.id === f) ? f : 'general';
  });
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [email, setEmail] = useState('');
  const [withBrowser, setWithBrowser] = useState(true);
  const [website, setWebsite] = useState('');
  const [config, setConfig] = useState<FeedbackConfig | null | undefined>(undefined);
  const [state, setState] = useState<{ phase: 'edit' | 'sending' | 'sent'; error?: string; number?: number }>({ phase: 'edit' });
  const shownAt = useRef(Date.now());
  const page = useMemo(() => cameFrom(params), [params]);

  const k = kindById(kind)!;
  useEffect(() => applyHead(null, headFor(k)), [k]);
  useEffect(() => {
    loadFeedbackConfig().then(setConfig);
  }, []);

  const pickKind = (id: FeedbackType) => {
    setKind(id);
    const next = new URLSearchParams(location.search);
    try {
      history.replaceState(null, '', `/${kindById(id)!.slug}${next.toString() ? `?${next}` : ''}`);
    } catch {
      /* a sandboxed frame may refuse; the page still works */
    }
  };
  const pickApp = (id: string) => {
    setAppId(id);
    setFeature('general');
  };

  const appInfo = config?.apps?.[appId];
  const isPublic = appInfo ? appInfo.public : false;
  const askEmail = !!appInfo?.email;
  const unavailable = config?.enabled === false;

  const titleOk = title.trim().length >= TITLE_MIN && title.trim().length <= TITLE_MAX;
  const detailsOk = details.trim().length >= TEXT_MIN && details.length <= TEXT_MAX;
  const [tried, setTried] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!titleOk || !detailsOk || state.phase === 'sending') return;
    setState({ phase: 'sending' });
    const result = await sendFeedback({
      type: kind,
      app: appId,
      feature,
      title: title.trim(),
      description: details.trim(),
      email: askEmail ? email.trim() : '',
      page,
      browser: withBrowser ? navigator.userAgent : '',
      website,
      elapsed: Date.now() - shownAt.current,
    });
    if (result.ok) setState({ phase: 'sent', number: result.number });
    else setState({ phase: 'edit', error: result.error });
  };

  const again = () => {
    setTitle('');
    setDetails('');
    setTried(false);
    shownAt.current = Date.now();
    setState({ phase: 'edit' });
  };

  return (
    <div className="home tool">
      <header className="home-top">
        <a className="btn" href="/">
          <ArrowLeft size={15} strokeWidth={1.5} /> All tools
        </a>
        <span className="spacer" />
        <a className="brand" href="/">
          <Logo />
          editor
        </a>
        <span className="spacer" />
        <span className="home-top-balance" />
      </header>
      <main className="tool-main fb-main">
        <h1>{k.h1}</h1>
        <p className="lead">{k.lead}</p>

        <div className="fb-kinds" role="radiogroup" aria-label="What is this about?">
          {KINDS.map((x) => {
            const Icon = ICONS[x.id];
            return (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={x.id === kind}
                className="fb-kind"
                onClick={() => pickKind(x.id)}
                disabled={state.phase === 'sending'}
              >
                <Icon size={18} strokeWidth={1.5} />
                <span>{x.label}</span>
              </button>
            );
          })}
        </div>

        {state.phase === 'sent' ? (
          <div className="fb-card fb-done" role="status">
            <CircleCheck size={28} strokeWidth={1.5} />
            <h2>Thanks, we got it.</h2>
            <p>
              {kind === 'feature' ? 'We read every request and use them to decide what to build next.' : 'We’ll look into it as soon as we can.'}
              {state.number ? ` Your reference is #${state.number}.` : ''}
            </p>
            <div className="home-row">
              <button className="btn outline" onClick={again}>
                Send another
              </button>
              <a className="btn primary" href={page || '/'}>
                {page ? 'Back to where you were' : 'Back to all tools'}
              </a>
            </div>
          </div>
        ) : unavailable ? (
          <div className="fb-card">
            <p>
              This form isn’t available right now. You can email us at <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
            </p>
          </div>
        ) : (
          <form className="fb-card fb-form" onSubmit={submit} noValidate>
            <div className="fb-row">
              {APPS.length > 1 && (
                <label className="fb-field">
                  <span className="fb-lab">App</span>
                  <select className="fb-input" value={appId} onChange={(e) => pickApp(e.target.value)}>
                    {APPS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="fb-field grow">
                <span className="fb-lab">Tool or feature</span>
                <select className="fb-input" value={feature} onChange={(e) => setFeature(e.target.value)}>
                  {app.groups.map((g, i) =>
                    g.name ? (
                      <optgroup key={g.name} label={g.name}>
                        {g.features.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </optgroup>
                    ) : (
                      g.features.map((f) => (
                        <option key={`${i}-${f.id}`} value={f.id}>
                          {f.name}
                        </option>
                      ))
                    ),
                  )}
                </select>
              </label>
            </div>

            <label className="fb-field">
              <span className="fb-lab">Title</span>
              <input
                className="fb-input"
                value={title}
                maxLength={TITLE_MAX}
                placeholder={k.titlePlaceholder}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={tried && !titleOk}
              />
              {tried && !titleOk && <span className="fb-err">Write a short title, at least {TITLE_MIN} characters.</span>}
            </label>

            <label className="fb-field">
              <span className="fb-lab">{k.detailsLabel}</span>
              <textarea
                className="fb-input fb-text"
                value={details}
                maxLength={TEXT_MAX}
                rows={7}
                placeholder={k.detailsPlaceholder}
                onChange={(e) => setDetails(e.target.value)}
                aria-invalid={tried && !detailsOk}
              />
              <span className="fb-meta">
                {tried && !detailsOk ? (
                  <span className="fb-err">Tell us a little more, at least {TEXT_MIN} characters.</span>
                ) : (
                  <span />
                )}
                <span className="fb-count">
                  {details.length}/{TEXT_MAX}
                </span>
              </span>
            </label>

            {askEmail && (
              <label className="fb-field">
                <span className="fb-lab">
                  Email <span className="fb-opt">optional, if you’d like a reply</span>
                </span>
                <input className="fb-input" type="email" value={email} maxLength={254} autoComplete="email" onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </label>
            )}

            {/* Hidden from people; bots that fill every field give themselves away. */}
            <div className="fb-trap" aria-hidden="true">
              <label>
                Website
                <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
              </label>
            </div>

            <label className="fb-check" title={navigator.userAgent}>
              <input type="checkbox" checked={withBrowser} onChange={(e) => setWithBrowser(e.target.checked)} />
              Include my browser and device type, to help us find the problem
            </label>

            <p className="fb-note">
              {isPublic
                ? 'Messages are posted publicly on our issue tracker, so please don’t include passwords, personal details or private files.'
                : 'Please don’t include passwords or other private details.'}
              {' '}
              See our <a href="/privacy">privacy policy</a>.
            </p>

            {state.error && (
              <p className="fb-err fb-send-err" role="alert">
                {state.error}
              </p>
            )}

            <div className="fb-actions">
              <button className="btn primary big" type="submit" disabled={state.phase === 'sending'}>
                {state.phase === 'sending' ? (
                  <>
                    <span className="spin" /> Sending…
                  </>
                ) : (
                  SEND_LABEL[kind]
                )}
              </button>
            </div>
          </form>
        )}
      </main>
      <div dangerouslySetInnerHTML={{ __html: footerHtml() }} />
    </div>
  );
}

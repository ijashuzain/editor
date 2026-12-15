// Meta tag generator: fields in, <head> tags out, with search and link previews.
// Nothing is fetched: the preview picture loads straight from the address typed.

import { useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ImageOff } from 'lucide-react';
import { EMPTY_META, breadcrumbUrl, buildMetaTags, clip, descriptionLevel, hostOf, isFullUrl, parseMetaTags, titleLevel } from '../../web/meta';
import type { Level, MetaInput } from '../../web/meta';
import { Bar, Check, CopyButton, DownloadButton, Pane, Seg, toast } from '../dev/parts';

const LEVEL_TEXT: Record<Level, string> = { ok: 'Good length', short: 'A little short', long: 'May be cut off', empty: '' };

function Field({ label, hint, count, level, children }: { label: string; hint?: string; count?: number; level?: Level; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="web-field">
      <div className="web-field-head">
        <label htmlFor={id}>{label}</label>
        <span className="spacer" />
        {count !== undefined && (
          <span className={`web-count ${level ?? ''}`}>
            {count}
            {level && level !== 'empty' ? ` · ${LEVEL_TEXT[level]}` : ''}
          </span>
        )}
      </div>
      {children(id)}
      {hint && <p className="web-hint muted">{hint}</p>}
    </div>
  );
}

function PreviewImage({ src, className }: { src: string; className: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!isFullUrl(src) || failed === src)
    return (
      <div className={`${className} web-noimg`} aria-hidden>
        <ImageOff size={22} strokeWidth={1.5} />
      </div>
    );
  return <img className={className} src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(src)} />;
}

export default function MetaTagTool() {
  const [m, setM] = useState<MetaInput>({ ...EMPTY_META });
  const [paste, setPaste] = useState('');
  const set = <K extends keyof MetaInput>(k: K) => (v: MetaInput[K]) => setM((cur) => ({ ...cur, [k]: v }));
  const text = (k: 'title' | 'url' | 'image' | 'imageAlt' | 'siteName' | 'xHandle' | 'locale' | 'themeColor') => ({
    value: m[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k)(e.target.value),
  });

  const html = useMemo(() => buildMetaTags(m), [m]);
  const title = m.title.trim() || 'Your page title';
  const desc = m.description.trim() || 'Your page description shows here. Describe the page in a sentence or two.';
  const host = hostOf(m.url) || 'example.com';
  const urlProblem = m.url.trim() && !isFullUrl(m.url) ? 'Use the full address, starting https://' : '';
  const imageProblem = m.image.trim() && !isFullUrl(m.image) ? 'Link previews need the full address of the picture, starting https://' : '';

  const readTags = () => {
    const found = parseMetaTags(paste);
    const n = Object.keys(found).length;
    if (!n) {
      toast('No title or meta tags were found in that HTML.', 'error');
      return;
    }
    setM({ ...EMPTY_META, ...found });
    toast(`Read ${n} ${n === 1 ? 'field' : 'fields'} from the HTML.`, 'ok');
  };

  return (
    <div className="dev web">
      <div className="dev-card">
        <Field label="Page title" count={m.title.trim().length} level={titleLevel(m.title)}>
          {(id) => <input id={id} className="dev-field" placeholder="For example: Handmade Leather Wallets | Kochi Leather Co." {...text('title')} />}
        </Field>
        <Field label="Description" count={m.description.trim().length} level={descriptionLevel(m.description)}>
          {(id) => (
            <textarea
              id={id}
              className="dev-field web-desc"
              rows={3}
              value={m.description}
              placeholder="One or two sentences that say what the page offers and why to click."
              onChange={(e) => set('description')(e.target.value)}
            />
          )}
        </Field>
        <div className="web-grid">
          <Field label="Page address" hint={urlProblem || 'Used as the canonical link and og:url.'}>
            {(id) => <input id={id} className={`dev-field${urlProblem ? ' invalid' : ''}`} inputMode="url" placeholder="https://example.com/wallets" {...text('url')} />}
          </Field>
          <Field label="Site name">{(id) => <input id={id} className="dev-field" placeholder="Kochi Leather Co." {...text('siteName')} />}</Field>
          <Field label="Share picture address" hint={imageProblem || '1200 × 630 pixels works on every network.'}>
            {(id) => <input id={id} className={`dev-field${imageProblem ? ' invalid' : ''}`} inputMode="url" placeholder="https://example.com/share.jpg" {...text('image')} />}
          </Field>
          <Field label="Picture description" hint="Read aloud by screen readers.">
            {(id) => <input id={id} className="dev-field" placeholder="A brown leather wallet on a desk" {...text('imageAlt')} />}
          </Field>
          <Field label="X account">{(id) => <input id={id} className="dev-field" placeholder="@yoursite" {...text('xHandle')} />}</Field>
          <Field label="Language and region" hint="Optional, such as en_US or ml_IN.">
            {(id) => <input id={id} className="dev-field" placeholder="en_US" {...text('locale')} />}
          </Field>
          <Field label="Theme color" hint="Colors the browser bar on some phones.">
            {(id) => (
              <div className="web-color">
                <input type="color" aria-label="Pick theme color" value={/^#[0-9a-f]{6}$/i.test(m.themeColor) ? m.themeColor : '#ffffff'} onChange={(e) => set('themeColor')(e.target.value)} />
                <input id={id} className="dev-field" placeholder="#2383e2" {...text('themeColor')} />
              </div>
            )}
          </Field>
          <Field label="Page type">
            {(id) => (
              <select id={id} className="dev-select web-select" value={m.type} onChange={(e) => set('type')(e.target.value as MetaInput['type'])}>
                <option value="website">Website</option>
                <option value="article">Article or blog post</option>
                <option value="product">Product</option>
                <option value="profile">Profile</option>
              </select>
            )}
          </Field>
        </div>
        <Bar>
          <Seg
            label="X card"
            value={m.card}
            onChange={set('card')}
            options={[
              { id: 'summary_large_image', label: 'Large picture' },
              { id: 'summary', label: 'Small picture' },
            ]}
          />
          <Check checked={m.index} onChange={set('index')}>
            Show in search results
          </Check>
          <Check checked={m.follow} onChange={set('follow')}>
            Follow links
          </Check>
          <Check checked={m.basics} onChange={set('basics')}>
            Add charset and viewport
          </Check>
        </Bar>
      </div>

      <details className="web-import">
        <summary>Start from a page you already have</summary>
        <p className="muted web-hint">Open the page, view its source (Ctrl+U), and paste the HTML or just its &lt;head&gt; here.</p>
        <Pane label="Page HTML" value={paste} onChange={setPaste} rows={5} placeholder="<head> … </head>" />
        <div>
          <button className="btn outline" disabled={!paste.trim()} onClick={readTags}>
            Read the tags
          </button>
        </div>
      </details>

      <h2 className="dev-h">Previews</h2>
      <div className="web-previews">
        <figure className="web-prev">
          <figcaption className="muted">Google search result</figcaption>
          <div className="serp">
            <div className="serp-site">
              <span className="serp-fav" aria-hidden>
                {(m.siteName.trim() || host).charAt(0).toUpperCase()}
              </span>
              <span>
                <span className="serp-name">{m.siteName.trim() || host}</span>
                <span className="serp-url">{breadcrumbUrl(isFullUrl(m.url) ? m.url : `https://${host}`)}</span>
              </span>
            </div>
            <div className="serp-title">{clip(title, 60)}</div>
            <div className="serp-desc">{clip(desc, 158)}</div>
          </div>
        </figure>
        <figure className="web-prev">
          <figcaption className="muted">Facebook, LinkedIn and WhatsApp</figcaption>
          <div className="og-card">
            <PreviewImage src={m.image} className="og-img" />
            <div className="og-body">
              <div className="og-host">{host.toUpperCase()}</div>
              <div className="og-title">{clip(title, 88)}</div>
              <div className="og-desc">{clip(desc, 110)}</div>
            </div>
          </div>
        </figure>
        <figure className="web-prev">
          <figcaption className="muted">X (Twitter)</figcaption>
          {m.card === 'summary' || !isFullUrl(m.image) ? (
            <div className="x-card small">
              <PreviewImage src={m.image} className="x-img" />
              <div className="x-body">
                <div className="x-host">{host}</div>
                <div className="x-title">{clip(title, 70)}</div>
                <div className="x-desc">{clip(desc, 100)}</div>
              </div>
            </div>
          ) : (
            <div className="x-card large">
              <PreviewImage src={m.image} className="x-img" />
              <span className="x-label">{clip(title, 60)}</span>
              <div className="x-host below">From {host}</div>
            </div>
          )}
        </figure>
      </div>
      <p className="web-hint muted">Search engines and networks choose what to show, so the real result can differ a little.</p>

      <Pane
        label="Paste into your page’s <head>"
        value={html}
        readOnly
        rows={Math.min(22, Math.max(6, html.split('\n').length + 1))}
        placeholder="Fill in a title to start."
        actions={
          <>
            <CopyButton text={html} />
            <DownloadButton name="meta-tags.html" data={html ? `${html}\n` : ''} type="text/html" />
          </>
        }
      />
    </div>
  );
}

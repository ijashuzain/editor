// QR code scanner: reads a QR code from a picture with jsQR (Apache-2.0) and says
// what it holds (a link, Wi-Fi details, a contact and so on). Nothing is opened or
// joined by itself; the page shows the contents first.

import jsQR from 'jsqr';

export type ScanKind = 'url' | 'wifi' | 'email' | 'phone' | 'sms' | 'contact' | 'geo' | 'text';

export interface Scanned {
  kind: ScanKind;
  /** Short label for the kind, e.g. "Link". */
  label: string;
  /** Labelled parts to show, in order. */
  fields: [string, string][];
  /** A link that is safe to offer as a button: http(s), mailto:, tel: or sms: only. */
  href?: string;
}

const LABELS: Record<ScanKind, string> = {
  url: 'Link',
  wifi: 'Wi-Fi network',
  email: 'Email',
  phone: 'Phone number',
  sms: 'Text message',
  contact: 'Contact',
  geo: 'Location',
  text: 'Text',
};

/** Split "K:v;K:v;" with backslash escapes, as Wi-Fi and MECARD codes use. */
function splitFields(body: string): [string, string][] {
  const out: [string, string][] = [];
  let key = '';
  let val = '';
  let inKey = true;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '\\' && i + 1 < body.length) {
      if (inKey) key += body[++i];
      else val += body[++i];
    } else if (inKey && ch === ':') inKey = false;
    else if (!inKey && ch === ';') {
      out.push([key.trim().toUpperCase(), val]);
      key = '';
      val = '';
      inKey = true;
    } else if (inKey) key += ch;
    else val += ch;
  }
  if (key && !inKey) out.push([key.trim().toUpperCase(), val]);
  return out;
}

function vcard(text: string): [string, string][] {
  const fields: [string, string][] = [];
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const names: Record<string, string> = { FN: 'Name', ORG: 'Company', TITLE: 'Job title', TEL: 'Phone', EMAIL: 'Email', URL: 'Website', ADR: 'Address', NOTE: 'Note' };
  let hasFn = false;
  for (const line of lines) {
    const m = /^([A-Za-z-]+)(?:;[^:]*)?:(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toUpperCase();
    let v = m[2].replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ', ');
    if (key === 'N' && !hasFn) {
      const [last, first] = v.split(';');
      v = [first, last].filter(Boolean).join(' ');
      if (v) fields.unshift(['Name', v]);
      continue;
    }
    if (key === 'ADR') v = v.split(';').filter(Boolean).join(', ');
    if (key === 'FN') {
      hasFn = true;
      const i = fields.findIndex(([l]) => l === 'Name');
      if (i >= 0) fields.splice(i, 1);
      fields.unshift(['Name', v]);
      continue;
    }
    if (names[key] && v) fields.push([names[key], v]);
  }
  return fields;
}

/** Say what a scanned QR code holds. */
export function describe(raw: string): Scanned {
  const text = raw.trim();
  const make = (kind: ScanKind, fields: [string, string][], href?: string): Scanned => ({ kind, label: LABELS[kind], fields, href });

  if (/^https?:\/\/\S+$/i.test(text)) return make('url', [['Address', text]], text);
  if (/^www\.\S+\.\S+$/i.test(text)) return make('url', [['Address', text]], `https://${text}`);

  if (/^WIFI:/i.test(text)) {
    const f = Object.fromEntries(splitFields(text.slice(5)));
    const security = f.T ? (/^nopass$/i.test(f.T) ? 'None' : f.T.toUpperCase()) : f.P ? 'WPA' : 'None';
    const fields: [string, string][] = [['Network', f.S ?? '']];
    fields.push(['Security', security]);
    if (f.P) fields.push(['Password', f.P]);
    if (/^true$/i.test(f.H ?? '')) fields.push(['Hidden', 'Yes']);
    return make('wifi', fields);
  }

  if (/^mailto:/i.test(text)) {
    const [addr, query = ''] = text.slice(7).split('?');
    const q = new URLSearchParams(query);
    const fields: [string, string][] = [['To', decodeURIComponent(addr)]];
    if (q.get('subject')) fields.push(['Subject', q.get('subject')!]);
    if (q.get('body')) fields.push(['Message', q.get('body')!]);
    return make('email', fields, text);
  }
  if (/^MATMSG:/i.test(text)) {
    const f = Object.fromEntries(splitFields(text.slice(7)));
    const fields: [string, string][] = [['To', f.TO ?? '']];
    if (f.SUB) fields.push(['Subject', f.SUB]);
    if (f.BODY) fields.push(['Message', f.BODY]);
    return make('email', fields, f.TO ? `mailto:${f.TO}` : undefined);
  }
  if (/^tel:/i.test(text)) {
    const n = text.slice(4);
    return make('phone', [['Number', n]], `tel:${n.replace(/[^\d+#*]/g, '')}`);
  }
  if (/^(smsto|sms):/i.test(text)) {
    const body = text.replace(/^(smsto|sms):/i, '');
    const [n, ...rest] = body.split(/[:?]/);
    let msg = rest.join(':');
    if (/^body=/i.test(msg)) msg = decodeURIComponent(msg.slice(5));
    const fields: [string, string][] = [['Number', n]];
    if (msg) fields.push(['Message', msg]);
    return make('sms', fields, `sms:${n.replace(/[^\d+]/g, '')}`);
  }
  if (/^BEGIN:VCARD/i.test(text)) return make('contact', vcard(text));
  if (/^MECARD:/i.test(text)) {
    const names: Record<string, string> = { N: 'Name', TEL: 'Phone', EMAIL: 'Email', URL: 'Website', ADR: 'Address', ORG: 'Company', NOTE: 'Note' };
    const fields = splitFields(text.slice(7))
      .filter(([k, v]) => names[k] && v)
      .map(([k, v]): [string, string] => [names[k], k === 'N' ? v.split(',').reverse().join(' ').trim() : v]);
    return make('contact', fields);
  }
  const geo = /^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i.exec(text);
  if (geo) return make('geo', [['Latitude', geo[1]], ['Longitude', geo[2]]], `https://www.openstreetmap.org/?mlat=${geo[1]}&mlon=${geo[2]}#map=16/${geo[1]}/${geo[2]}`);

  return make('text', [['Text', raw]]);
}

/** Sizes to try, biggest first: photos from phones are large, and QR codes read
 *  better (and much faster) a little smaller. */
export function decodeSizes(w: number, h: number): number[] {
  const long = Math.max(w, h);
  const sizes = [Math.min(long, 1600), 1000, 640, 400].filter((s) => s <= long);
  return [...new Set(sizes.length ? sizes : [long])];
}

/** Find a QR code in RGBA pixels. Tries dark-on-light and light-on-dark codes. */
export function decodePixels(data: Uint8ClampedArray, width: number, height: number): string | null {
  const found = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
  return found ? found.data : null;
}

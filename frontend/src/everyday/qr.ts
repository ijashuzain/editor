// QR codes: what goes inside them (link, text, Wi-Fi, contact …) and drawing them
// as SVG or PNG. Encoding uses qrcode-generator (MIT). Runs in the browser only.

import qrcode from 'qrcode-generator';

// Encode text as UTF-8 so any language and emoji scan correctly.
qrcode.stringToBytes = (s: string) => [...new TextEncoder().encode(s)];

export type QrKind = 'url' | 'text' | 'wifi' | 'email' | 'phone' | 'sms' | 'contact';
export type Level = 'L' | 'M' | 'Q' | 'H';

export interface QrFields {
  url: string;
  text: string;
  ssid: string;
  password: string;
  security: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
  email: string;
  subject: string;
  body: string;
  phone: string;
  message: string;
  firstName: string;
  lastName: string;
  org: string;
  title: string;
  contactPhone: string;
  contactEmail: string;
  website: string;
  address: string;
}

export const EMPTY_FIELDS: QrFields = {
  url: '',
  text: '',
  ssid: '',
  password: '',
  security: 'WPA',
  hidden: false,
  email: '',
  subject: '',
  body: '',
  phone: '',
  message: '',
  firstName: '',
  lastName: '',
  org: '',
  title: '',
  contactPhone: '',
  contactEmail: '',
  website: '',
  address: '',
};

/** Wi-Fi and MECARD-style fields escape \ ; , : and ". */
const escWifi = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
/** vCard text values escape \ ; , and new lines. */
const escVcard = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

/** A link as typed, with https:// added when it has no scheme. */
export function normalizeUrl(s: string): string {
  const t = s.trim();
  if (!t) return '';
  return /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
}

/** The text stored in the code for each kind. Empty when there is nothing to encode yet. */
export function payload(kind: QrKind, f: QrFields): string {
  switch (kind) {
    case 'url':
      return normalizeUrl(f.url);
    case 'text':
      return f.text;
    case 'wifi': {
      if (!f.ssid) return '';
      const pass = f.security === 'nopass' ? '' : `P:${escWifi(f.password)};`;
      return `WIFI:T:${f.security};S:${escWifi(f.ssid)};${pass}${f.hidden ? 'H:true;' : ''};`;
    }
    case 'email': {
      if (!f.email.trim()) return '';
      const q = [f.subject && `subject=${encodeURIComponent(f.subject)}`, f.body && `body=${encodeURIComponent(f.body)}`].filter(Boolean).join('&');
      return `mailto:${f.email.trim()}${q ? `?${q}` : ''}`;
    }
    case 'phone':
      return f.phone.trim() ? `tel:${f.phone.replace(/[^\d+*#]/g, '')}` : '';
    case 'sms':
      return f.phone.trim() ? `SMSTO:${f.phone.replace(/[^\d+*#]/g, '')}:${f.message}` : '';
    case 'contact': {
      if (![f.firstName, f.lastName, f.org, f.contactPhone, f.contactEmail].some((v) => v.trim())) return '';
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${escVcard(f.lastName)};${escVcard(f.firstName)};;;`,
        `FN:${escVcard([f.firstName, f.lastName].filter(Boolean).join(' ') || f.org)}`,
        f.org && `ORG:${escVcard(f.org)}`,
        f.title && `TITLE:${escVcard(f.title)}`,
        f.contactPhone && `TEL;TYPE=CELL:${f.contactPhone.trim()}`,
        f.contactEmail && `EMAIL:${f.contactEmail.trim()}`,
        f.website && `URL:${normalizeUrl(f.website)}`,
        f.address && `ADR;TYPE=WORK:;;${escVcard(f.address)};;;;`,
        'END:VCARD',
      ];
      return lines.filter(Boolean).join('\r\n');
    }
  }
}

export interface Matrix {
  size: number;
  dark: (row: number, col: number) => boolean;
}

/** The QR code for some text, or null when it is too long to fit in one code. */
export function makeMatrix(text: string, level: Level): Matrix | null {
  try {
    const qr = qrcode(0, level);
    qr.addData(text, 'Byte');
    qr.make();
    const size = qr.getModuleCount();
    return { size, dark: (r, c) => qr.isDark(r, c) };
  } catch {
    return null;
  }
}

export interface Style {
  fg: string;
  bg: string;
  /** Quiet zone around the code, in modules. Scanners need about 4. */
  margin: number;
  /** Rounded dots instead of squares. */
  rounded: boolean;
  /** A picture in the middle, as a data URL. */
  logo?: string;
  /** Logo width as a share of the code's width (0–0.3). */
  logoSize: number;
}

/** Dark modules as one SVG path, in module units. */
export function modulesPath(m: Matrix, margin: number, rounded: boolean, skip?: (r: number, c: number) => boolean): string {
  const parts: string[] = [];
  for (let r = 0; r < m.size; r++) {
    for (let c = 0; c < m.size; c++) {
      if (!m.dark(r, c) || skip?.(r, c)) continue;
      const x = c + margin;
      const y = r + margin;
      parts.push(rounded ? `M${x + 0.5} ${y}a.5 .5 0 1 0 0 1a.5 .5 0 1 0 0-1z` : `M${x} ${y}h1v1h-1z`);
    }
  }
  return parts.join('');
}

const isFinder = (m: Matrix, r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= m.size - 7) || (r >= m.size - 7 && c < 7);

/** The area the logo covers, in modules from the top-left of the code (not counting the margin). */
export function logoBox(m: Matrix, share: number) {
  const s = Math.max(0, Math.min(0.3, share)) * m.size;
  const o = (m.size - s) / 2;
  return { x: o, y: o, s };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** A standalone SVG of the code, `px` pixels wide. */
export function qrSvg(m: Matrix, st: Style, px = 512): string {
  const full = m.size + st.margin * 2;
  const box = st.logo ? logoBox(m, st.logoSize) : null;
  // Leave the modules under the logo empty, with a one-module gap around it.
  const skip = box ? (r: number, c: number) => c + 1 > box.x - 1 && c < box.x + box.s + 1 && r + 1 > box.y - 1 && r < box.y + box.s + 1 : undefined;
  // Rounded dots keep the three corner squares square-ish but soft, so scanners find them.
  const finders = st.rounded ? finderShapes(m, st.margin) : '';
  const body = modulesPath(m, st.margin, st.rounded, (r, c) => (st.rounded && isFinder(m, r, c)) || !!skip?.(r, c));
  const logo =
    box && st.logo
      ? `<image href="${esc(st.logo)}" x="${box.x + st.margin}" y="${box.y + st.margin}" width="${box.s}" height="${box.s}" preserveAspectRatio="xMidYMid meet"/>`
      : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" width="${px}" height="${px}" shape-rendering="${st.rounded ? 'geometricPrecision' : 'crispEdges'}">${
    st.bg === 'transparent' ? '' : `<rect width="${full}" height="${full}" fill="${esc(st.bg)}"/>`
  }<path fill="${esc(st.fg)}" d="${body}${finders}"/>${logo}</svg>`;
}

/** The three corner squares, drawn with rounded corners (outer ring and centre). */
function finderShapes(m: Matrix, margin: number): string {
  const ring = (x: number, y: number) =>
    // 7×7 outer rounded square minus 5×5 inner, then the 3×3 centre.
    `M${x + 1.5} ${y}h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5z` +
    `M${x + 1.8} ${y + 1}a.8 .8 0 0 0-.8 .8v3.4a.8 .8 0 0 0 .8 .8h3.4a.8 .8 0 0 0 .8-.8v-3.4a.8 .8 0 0 0-.8-.8z` +
    `M${x + 2.8} ${y + 2}h1.4a.8 .8 0 0 1 .8 .8v1.4a.8 .8 0 0 1-.8 .8h-1.4a.8 .8 0 0 1-.8-.8v-1.4a.8 .8 0 0 1 .8-.8z`;
  const far = m.size - 7 + margin;
  return ring(margin, margin) + ring(far, margin) + ring(margin, far);
}

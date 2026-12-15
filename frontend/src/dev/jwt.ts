// JWT decoding. Reads the header and payload of a JSON Web Token so they can be
// looked at; it does not check the signature, because that needs the issuer's
// secret or public key. Nothing here sends the token anywhere.

import { Base64Error, base64ToBytes } from './base64';

export interface JwtTimes {
  /** Claim name, e.g. exp. */
  claim: 'exp' | 'nbf' | 'iat' | 'auth_time';
  label: string;
  /** Unix seconds as written in the token. */
  seconds: number;
  date: Date;
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: unknown;
  /** The payload as text when it is not JSON (some JWS carry plain text). */
  payloadText?: string;
  signature: string;
  /** JWE tokens have five parts and an encrypted payload. */
  encrypted: boolean;
  times: JwtTimes[];
  /** 'expired', 'not-yet' (nbf in the future), 'valid' or 'no-exp'. */
  status: 'expired' | 'not-yet' | 'valid' | 'no-exp';
}

export class JwtError extends Error {}

const TIME_LABELS: Record<JwtTimes['claim'], string> = { exp: 'Expires', nbf: 'Not before', iat: 'Issued at', auth_time: 'Signed in at' };

/** Pulls the token out of a pasted line such as "Bearer eyJ…" or "Authorization: Bearer eyJ…". */
export function cleanToken(input: string): string {
  return input.trim().replace(/^authorization\s*:\s*/i, '').replace(/^bearer\s+/i, '').replace(/^["']|["']$/g, '').replace(/\s+/g, '');
}

function decodePart(part: string, name: string): string {
  if (!part) throw new JwtError(`The ${name} is empty.`);
  if (/[^A-Za-z0-9_\-+/=]/.test(part)) throw new JwtError(`The ${name} has characters that cannot be in a JWT.`);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(base64ToBytes(part));
  } catch (e) {
    if (e instanceof Base64Error) throw new JwtError(`The ${name} is not valid Base64URL.`);
    throw new JwtError(`The ${name} is not readable text.`);
  }
}

export function decodeJwt(input: string, now = Date.now()): DecodedJwt {
  const token = cleanToken(input);
  if (!token) throw new JwtError('Paste a token.');
  const parts = token.split('.');
  if (parts.length !== 3 && parts.length !== 5)
    throw new JwtError(`A JWT has three parts separated by dots; this has ${parts.length}.`);

  let header: unknown;
  const headerText = decodePart(parts[0], 'header');
  try {
    header = JSON.parse(headerText);
  } catch {
    throw new JwtError('The header is not JSON, so this is not a JWT.');
  }
  if (!header || typeof header !== 'object' || Array.isArray(header)) throw new JwtError('The header must be a JSON object.');

  if (parts.length === 5) {
    return { header: header as Record<string, unknown>, payload: null, signature: '', encrypted: true, times: [], status: 'no-exp' };
  }

  const payloadText = decodePart(parts[1], 'payload');
  let payload: unknown;
  let asText: string | undefined;
  try {
    payload = JSON.parse(payloadText);
  } catch {
    payload = null;
    asText = payloadText;
  }

  const times: JwtTimes[] = [];
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    for (const claim of ['iat', 'nbf', 'exp', 'auth_time'] as const) {
      const v = (payload as Record<string, unknown>)[claim];
      if (typeof v === 'number' && Number.isFinite(v)) times.push({ claim, label: TIME_LABELS[claim], seconds: v, date: new Date(v * 1000) });
    }
  }
  const exp = times.find((t) => t.claim === 'exp');
  const nbf = times.find((t) => t.claim === 'nbf');
  const status: DecodedJwt['status'] = nbf && nbf.seconds * 1000 > now ? 'not-yet' : !exp ? 'no-exp' : exp.seconds * 1000 <= now ? 'expired' : 'valid';

  return { header: header as Record<string, unknown>, payload, payloadText: asText, signature: parts[2], encrypted: false, times, status };
}

/** Plain-language meaning of well-known claims, shown next to them. */
export const CLAIM_NAMES: Record<string, string> = {
  iss: 'Issuer',
  sub: 'Subject (usually the user id)',
  aud: 'Audience',
  exp: 'Expires',
  nbf: 'Not before',
  iat: 'Issued at',
  jti: 'Token id',
  azp: 'Authorized party',
  scope: 'Scopes',
  scp: 'Scopes',
  name: 'Name',
  email: 'Email',
  email_verified: 'Email verified',
  roles: 'Roles',
  sid: 'Session id',
  nonce: 'Nonce',
  auth_time: 'Signed in at',
  alg: 'Signing algorithm',
  typ: 'Type',
  kid: 'Key id',
  cty: 'Content type',
  enc: 'Encryption',
};

/** "in 3 hours", "5 minutes ago". */
export function relative(ms: number, now = Date.now()): string {
  const d = ms - now;
  const abs = Math.abs(d);
  const units: [number, string][] = [
    [365 * 86400000, 'year'],
    [30 * 86400000, 'month'],
    [86400000, 'day'],
    [3600000, 'hour'],
    [60000, 'minute'],
    [1000, 'second'],
  ];
  for (const [size, name] of units) {
    if (abs >= size || size === 1000) {
      const n = Math.round(abs / size);
      if (n === 0) return 'now';
      const s = `${n} ${name}${n === 1 ? '' : 's'}`;
      return d >= 0 ? `in ${s}` : `${s} ago`;
    }
  }
  return 'now';
}

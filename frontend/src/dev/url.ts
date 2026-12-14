// URL encoding. "Component" mode (encodeURIComponent) is for one value inside a
// URL, such as a query parameter; "Whole URL" mode (encodeURI) keeps : / ? # & =
// so a full address stays usable.

export type UrlMode = 'component' | 'uri';

export const encodeUrl = (s: string, mode: UrlMode, plusForSpace = false) => {
  const out = mode === 'uri' ? encodeURI(s) : encodeURIComponent(s);
  return plusForSpace ? out.replace(/%20/g, '+') : out;
};

export class UrlDecodeError extends Error {}

export function decodeUrl(s: string, mode: UrlMode, plusForSpace = false): string {
  const input = plusForSpace ? s.replace(/\+/g, ' ') : s;
  try {
    return mode === 'uri' ? decodeURI(input) : decodeURIComponent(input);
  } catch {
    const bad = /%(?![0-9a-f]{2})|%[0-9a-f]{2}/i.exec(input);
    throw new UrlDecodeError(
      bad && !/^%[0-9a-f]{2}$/i.test(bad[0])
        ? 'There is a % that is not followed by two hex digits.'
        : 'Some %-codes do not form valid UTF-8 text.',
    );
  }
}

export interface UrlParts {
  protocol: string;
  username: string;
  host: string;
  port: string;
  path: string;
  hash: string;
  params: [string, string][];
}

/** The parts of a full address, with query values already decoded; null if it is not one. */
export function parseUrl(s: string): UrlParts | null {
  const t = s.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) return null;
  try {
    const u = new URL(t);
    return {
      protocol: u.protocol.replace(/:$/, ''),
      username: u.username,
      host: u.hostname,
      port: u.port,
      path: decodeSafe(u.pathname),
      hash: decodeSafe(u.hash.replace(/^#/, '')),
      params: [...u.searchParams.entries()],
    };
  } catch {
    return null;
  }
}

function decodeSafe(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

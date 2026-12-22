// First-party Meta click-id capture. Runs on every page so a visitor who
// lands from a Meta ad and later opens /quote still has fbclid at submit.
// Independent of whether the Pixel script is loaded.

export const FBCLID_COOKIE = 'ggg_fbclid';
export const FBCLID_MAX_AGE_SEC = 90 * 24 * 60 * 60;
const MAX_LEN = 400;

export function clipFbclid(value: string | null | undefined): string | undefined {
  const t = (value ?? '').trim();
  return t ? t.slice(0, MAX_LEN) : undefined;
}

export function readCookie(cookieHeader: string, name: string): string | undefined {
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key !== name) continue;
    try {
      return clipFbclid(decodeURIComponent(part.slice(idx + 1).trim()));
    } catch {
      return clipFbclid(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export function fbclidFromSearch(search: string): string | undefined {
  try {
    return clipFbclid(new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('fbclid'));
  } catch {
    return undefined;
  }
}

/** Meta's _fbc cookie format: fb.1.{creationTimeMs}.{fbclid} */
export function buildFbc(fbclid: string, nowMs = Date.now()): string {
  return `fb.1.${nowMs}.${fbclid}`;
}

export function cookieWrite(name: string, value: string, maxAgeSec = FBCLID_MAX_AGE_SEC): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax; Secure`;
}

export interface MetaClickIds {
  fbclid?: string;
  fbp?: string;
  fbc?: string;
}

export function readMetaClickIds(cookieHeader: string, search = ''): MetaClickIds {
  const fbclid = fbclidFromSearch(search) ?? readCookie(cookieHeader, FBCLID_COOKIE);
  const fbp = readCookie(cookieHeader, '_fbp');
  const fbc = readCookie(cookieHeader, '_fbc') ?? (fbclid ? buildFbc(fbclid) : undefined);
  return { fbclid, fbp, fbc };
}

/** Persist fbclid from this page's URL into a first-party cookie. Safe to call on every page. */
export function captureFbclid(win: {
  location: { search: string };
  document: { cookie: string };
}): string | undefined {
  const fromUrl = fbclidFromSearch(win.location.search ?? '');
  const existing = readCookie(win.document.cookie ?? '', FBCLID_COOKIE);
  const fbclid = fromUrl ?? existing;
  if (fromUrl) {
    try {
      win.document.cookie = cookieWrite(FBCLID_COOKIE, fromUrl);
      if (!readCookie(win.document.cookie ?? '', '_fbc')) {
        win.document.cookie = cookieWrite('_fbc', buildFbc(fromUrl));
      }
    } catch {
      /* private mode / blocked cookies: submit can still read the URL */
    }
  }
  return fbclid;
}

export function newEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `lead-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

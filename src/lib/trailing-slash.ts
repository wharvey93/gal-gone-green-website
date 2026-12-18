const REDIRECT_METHODS = new Set(['GET', 'HEAD']);

/**
 * Final URL for a page request that is missing its trailing slash.
 *
 * Astro emits each page as `/path/index.html`, and the sitemap already lists
 * `/path/`. A request for `/path` has to land on that URL with a 301.
 * `/api/*` and any static file (a last segment that contains a dot) stay put.
 * Returns null when the request should be served as-is.
 */
export function trailingSlashRedirectUrl(url: URL, method: string): string | null {
  if (!REDIRECT_METHODS.has(method)) return null;

  const { pathname } = url;
  if (pathname === '/' || pathname.endsWith('/')) return null;
  if (pathname === '/api' || pathname.startsWith('/api/')) return null;

  const leaf = pathname.slice(pathname.lastIndexOf('/') + 1);
  if (leaf.includes('.')) return null;

  const dest = new URL(url.href);
  dest.pathname = `${pathname}/`;
  return dest.href;
}

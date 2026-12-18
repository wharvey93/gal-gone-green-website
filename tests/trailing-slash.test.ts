import { describe, expect, test } from 'vitest';
import worker from '../src/worker';
import { trailingSlashRedirectUrl } from '../src/lib/trailing-slash';

const origin = 'https://galgonegreen.com';

function target(path: string, method = 'GET') {
  const url = new URL(path, origin);
  return trailingSlashRedirectUrl(url, method);
}

describe('trailingSlashRedirectUrl', () => {
  test('sends extensionless page URLs to the trailing-slash URL', () => {
    expect(target('/about')).toBe(`${origin}/about/`);
    expect(target('/areas/harrisonburg')).toBe(`${origin}/areas/harrisonburg/`);
    expect(target('/quote')).toBe(`${origin}/quote/`);
    expect(target('/residential')).toBe(`${origin}/residential/`);
  });

  test('keeps the query string on the permanent URL', () => {
    expect(target('/quote?service=deep')).toBe(`${origin}/quote/?service=deep`);
  });

  test('HEAD redirects and other methods do not', () => {
    expect(target('/about', 'HEAD')).toBe(`${origin}/about/`);
    expect(target('/about', 'POST')).toBeNull();
  });

  test('leaves home, slashed pages, API routes, and static files alone', () => {
    expect(target('/')).toBeNull();
    expect(target('/about/')).toBeNull();
    expect(target('/areas/harrisonburg/')).toBeNull();
    expect(target('/api/submit-quote')).toBeNull();
    expect(target('/api/health')).toBeNull();
    expect(target('/api/submit-quote/')).toBeNull();
    expect(target('/favicon.png')).toBeNull();
    expect(target('/apple-touch-icon.png')).toBeNull();
    expect(target('/_astro/app.css')).toBeNull();
    expect(target('/images/og-default.jpg')).toBeNull();
    expect(target('/sitemap-0.xml')).toBeNull();
    expect(target('/sitemap-index.xml')).toBeNull();
    expect(target('/llms.txt')).toBeNull();
    expect(target('/robots.txt')).toBeNull();
  });
});

describe('worker trailing-slash redirect', () => {
  const fetched: string[] = [];
  const env = {
    ASSETS: {
      fetch: async (request: Request) => {
        fetched.push(new URL(request.url).pathname);
        return new Response('asset', { status: 200 });
      },
    },
  };

  async function hit(path: string, method = 'GET') {
    fetched.length = 0;
    return worker.fetch(new Request(`${origin}${path}`, { method }), env as never, {} as ExecutionContext);
  }

  test('301s a no-slash page and does not touch the asset bundle', async () => {
    const res = await hit('/about');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe(`${origin}/about/`);
    expect(fetched).toEqual([]);
  });

  test('301s a town page and preserves the query', async () => {
    const res = await hit('/areas/harrisonburg?ref=gsc');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe(`${origin}/areas/harrisonburg/?ref=gsc`);
    expect(fetched).toEqual([]);
  });

  test('serves the slashed page and static files from assets', async () => {
    const page = await hit('/about/');
    expect(page.status).toBe(200);
    expect(fetched).toEqual(['/about/']);

    const file = await hit('/favicon.png');
    expect(file.status).toBe(200);
    expect(fetched).toEqual(['/favicon.png']);
  });

  test('does not redirect API routes', async () => {
    const res = await hit('/api/submit-quote');
    expect(res.status).toBe(405);
    expect(res.headers.get('location')).toBeNull();
    expect(fetched).toEqual([]);
  });
});

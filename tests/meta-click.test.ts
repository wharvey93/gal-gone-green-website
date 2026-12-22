import { describe, expect, test } from 'vitest';
import {
  buildFbc,
  captureFbclid,
  fbclidFromSearch,
  readCookie,
  readMetaClickIds,
} from '../src/lib/meta-click';

describe('fbclid capture', () => {
  test('reads fbclid from the query string', () => {
    expect(fbclidFromSearch('?fbclid=abc123&utm_source=facebook')).toBe('abc123');
    expect(fbclidFromSearch('')).toBeUndefined();
  });

  test('reads a named cookie', () => {
    expect(readCookie('foo=1; ggg_fbclid=click99; _fbp=fb.1.2.3', 'ggg_fbclid')).toBe('click99');
  });

  test('stores fbclid from the landing URL in a first-party cookie', () => {
    const jar: string[] = [];
    const win = {
      location: { search: '?fbclid=landed' },
      document: {
        get cookie() { return jar.join('; '); },
        set cookie(v: string) { jar.push(v.split(';')[0]); },
      },
    };
    expect(captureFbclid(win)).toBe('landed');
    expect(win.document.cookie).toContain('ggg_fbclid=landed');
  });

  test('builds Meta fbc from a stored click id', () => {
    const ids = readMetaClickIds('ggg_fbclid=xyz', '');
    expect(ids.fbclid).toBe('xyz');
    expect(ids.fbc).toMatch(/^fb\.1\.\d+\.xyz$/);
    expect(buildFbc('xyz', 1700000000000)).toBe('fb.1.1700000000000.xyz');
  });
});

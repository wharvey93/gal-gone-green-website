import { describe, expect, test, vi } from 'vitest';
import {
  buildLeadPayload,
  metaCapiConfigured,
  normalizeEmail,
  normalizePhone,
  sendMetaLead,
  sha256Hex,
} from '../src/lib/meta-capi';

describe('Meta CAPI hashing', () => {
  test('normalizes email and US phone before hashing', () => {
    expect(normalizeEmail('  Jane@Example.COM ')).toBe('jane@example.com');
    expect(normalizePhone('(540) 555-0123')).toBe('15405550123');
    expect(normalizePhone('15405550123')).toBe('15405550123');
  });

  test('SHA-256 hex matches a known digest', async () => {
    expect(await sha256Hex('jane@example.com')).toBe(
      '8c87b489ce35cf2e2f39f80e282cb2e804932a56a213983eeeb428407d43b52d',
    );
  });

  test('Lead payload hashes contact data and never includes payment fields', async () => {
    const payload = await buildLeadPayload({
      eventId: 'evt-1',
      email: 'jane@example.com',
      phone: '(540) 555-0123',
      serviceType: 'residential-recurring',
      frequency: 'biweekly',
      fbclid: 'abc',
    });
    const user = payload.user_data as { em: string[]; ph: string[] };
    expect(payload.event_name).toBe('Lead');
    expect(payload.event_id).toBe('evt-1');
    expect(user.em[0]).toBe(await sha256Hex('jane@example.com'));
    expect(user.ph[0]).toBe(await sha256Hex('15405550123'));
    expect(JSON.stringify(payload)).not.toMatch(/card|cvv|payment|stripe/i);
    expect((payload.custom_data as { content_name: string; content_category: string }).content_name).toBe(
      'residential-recurring',
    );
    expect((payload.custom_data as { content_category: string }).content_category).toBe('biweekly');
  });
});

describe('Meta CAPI gating', () => {
  test('skips when pixel id or token is unset', async () => {
    expect(metaCapiConfigured({})).toBe(false);
    expect(await sendMetaLead({}, {
      eventId: 'e',
      email: 'jane@example.com',
      phone: '5405550123',
      serviceType: 'deep-clean',
    })).toBe('skipped');
  });

  test('posts a Lead event when both env vars are set', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}', { status: 200 }));
    const result = await sendMetaLead(
      { META_PIXEL_ID: '123', META_CAPI_ACCESS_TOKEN: 'token', META_TEST_EVENT_CODE: 'TEST1' },
      {
        eventId: 'evt-2',
        email: 'jane@example.com',
        phone: '5405550123',
        serviceType: 'deep-clean',
      },
      fetchImpl as unknown as typeof fetch,
    );
    expect(result).toBe('sent');
    expect(fetchImpl).toHaveBeenCalledOnce();
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.test_event_code).toBe('TEST1');
    expect(body.data[0].event_id).toBe('evt-2');
    expect(body.access_token).toBe('token');
  });
});

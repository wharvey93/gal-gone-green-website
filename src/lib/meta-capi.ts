// Meta Conversions API Lead sender. No-ops unless both a pixel ID and
// META_CAPI_ACCESS_TOKEN are set, so quote submit never depends on Meta.
// Never accepts or forwards card / payment fields.

export interface MetaCapiEnv {
  META_PIXEL_ID?: string;
  PUBLIC_META_PIXEL_ID?: string;
  NEXT_PUBLIC_META_PIXEL_ID?: string;
  META_CAPI_ACCESS_TOKEN?: string;
  META_TEST_EVENT_CODE?: string;
}

export interface MetaLeadInput {
  eventId: string;
  eventSourceUrl?: string;
  email: string;
  phone: string;
  serviceType: string;
  frequency?: string;
  fbclid?: string;
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  userAgent?: string;
}

const GRAPH_VERSION = 'v21.0';

export function metaPixelId(env: MetaCapiEnv): string | undefined {
  const id = (env.META_PIXEL_ID || env.PUBLIC_META_PIXEL_ID || env.NEXT_PUBLIC_META_PIXEL_ID || '').trim();
  return id || undefined;
}

export function metaCapiConfigured(env: MetaCapiEnv): boolean {
  return Boolean(metaPixelId(env) && env.META_CAPI_ACCESS_TOKEN?.trim());
}

export function normalizeEmail(email: string): string | undefined {
  const v = email.trim().toLowerCase();
  return v.includes('@') ? v : undefined;
}

/** Digits only, with US country code when the form collected a 10-digit number. */
export function normalizePhone(phone: string): string | undefined {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return digits;
  return digits.length >= 10 ? digits : undefined;
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function sanitizeEventId(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const t = value.trim();
  if (!t || t.length > 100) return undefined;
  return t;
}

export async function buildLeadPayload(input: MetaLeadInput): Promise<Record<string, unknown>> {
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  const user_data: Record<string, unknown> = {};
  if (email) user_data.em = [await sha256Hex(email)];
  if (phone) user_data.ph = [await sha256Hex(phone)];
  if (input.fbc) user_data.fbc = input.fbc;
  else if (input.fbclid) user_data.fbc = `fb.1.${Date.now()}.${input.fbclid}`;
  if (input.fbp) user_data.fbp = input.fbp;
  if (input.clientIp) user_data.client_ip_address = input.clientIp;
  if (input.userAgent) user_data.client_user_agent = input.userAgent;

  const custom_data: Record<string, string> = {
    content_name: input.serviceType,
  };
  if (input.frequency) custom_data.content_category = input.frequency;

  return {
    event_name: 'Lead',
    event_time: Math.floor(Date.now() / 1000),
    event_id: input.eventId,
    action_source: 'website',
    event_source_url: input.eventSourceUrl,
    user_data,
    custom_data,
  };
}

export async function sendMetaLead(
  env: MetaCapiEnv,
  input: MetaLeadInput,
  fetchImpl: typeof fetch = fetch,
): Promise<'skipped' | 'sent' | 'failed'> {
  const pixelId = metaPixelId(env);
  const token = env.META_CAPI_ACCESS_TOKEN?.trim();
  if (!pixelId || !token) return 'skipped';

  try {
    const event = await buildLeadPayload(input);
    const body: Record<string, unknown> = {
      data: [event],
      access_token: token,
    };
    const testCode = env.META_TEST_EVENT_CODE?.trim();
    if (testCode) body.test_event_code = testCode;

    const res = await fetchImpl(`https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pixelId)}/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return 'sent';
    console.error('[meta-capi] Graph answered', res.status);
    return 'failed';
  } catch (e) {
    console.error('[meta-capi] failed', e instanceof Error ? e.name : 'Error');
    return 'failed';
  }
}

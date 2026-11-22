import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isAllowedFormOrigin, POST } from './route';

const validPayload = {
  name: 'Jan Kowalski',
  email: 'jan@example.com',
  message: 'Proszę o wycenę.',
  phone: '+48 500 600 700',
  subject: 'Malowanie',
};

describe('contact API route', () => {
  beforeEach(() => {
    process.env.BLOOMPIXEL_API_KEY = 'test-api-key';
    process.env.BLOOMPIXEL_API_SEND_URL = 'https://www.bloompixel.studio/api/forms/send';
    process.env.BLOOMPIXEL_FORM_ORIGIN = 'https://kscontractor.pl';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalizes only the leading www prefix and rejects other origin differences', () => {
    expect(isAllowedFormOrigin('https://WWW.KSCONTRACTOR.PL')).toBe(true);
    expect(isAllowedFormOrigin('https://kscontractor.pl')).toBe(true);
    expect(isAllowedFormOrigin('http://kscontractor.pl')).toBe(false);
    expect(isAllowedFormOrigin('https://kscontractor.pl:444')).toBe(false);
    expect(isAllowedFormOrigin('https://form.kscontractor.pl')).toBe(false);
    expect(isAllowedFormOrigin('https://other-domain.pl')).toBe(false);
  });

  it('sends the required and additional fields as JSON without a real network request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await POST(
      new Request('https://www.kscontractor.pl/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': 'pl' },
        body: JSON.stringify(validPayload),
      })
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, options] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe('https://www.bloompixel.studio/api/forms/send');
    expect(options.method).toBe('POST');
    expect(options.mode).toBeUndefined();
    expect(options.headers).toEqual({
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Origin: 'https://kscontractor.pl',
      'x-api-key': 'test-api-key',
    });
    expect(JSON.parse(String(options.body))).toEqual(validPayload);
  });

  it('reports failure unless BloomPixel explicitly returns success=true', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await POST(
      new Request('https://www.kscontractor.pl/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload),
      })
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ success: false });
  });
});

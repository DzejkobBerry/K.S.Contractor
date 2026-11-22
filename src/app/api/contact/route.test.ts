import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const validPayload = {
  name: 'Jan Kowalski',
  email: 'jan@example.com',
  message: 'Proszę o wycenę.',
  phone: '+48 500 600 700',
  subject: 'Malowanie',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('contact API compatibility route', () => {
  it('forwards JSON to BloomPixel without a real network request', async () => {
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload),
      })
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://www.bloompixel.studio/api/forms/send');
    expect(options.method).toBe('POST');
    expect(options.mode).toBeUndefined();
    expect(JSON.parse(String(options.body))).toEqual(validPayload);
  });

  it('rejects an incomplete payload before calling BloomPixel', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await POST(
      new Request('https://www.kscontractor.pl/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
    );

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

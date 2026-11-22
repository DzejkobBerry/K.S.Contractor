import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const DEFAULT_FORM_ENDPOINT = 'https://www.bloompixel.studio/api/forms/send';
const DEFAULT_FORM_ORIGIN = 'https://www.kscontractor.pl';
const ALLOWED_FORM_ORIGINS = [
  'https://www.kscontractor.pl',
  'https://kscontractor.pl',
] as const;

type ContactPayload = {
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
};

type FieldErrorCode = 'required' | 'invalid_email';

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const getEnvValue = (value: string | undefined) => {
  let normalized = (value ?? '').trim();

  for (let index = 0; index < 5; index += 1) {
    const first = normalized[0];
    const last = normalized[normalized.length - 1];
    if (normalized.length >= 2 && first === last && (first === '"' || first === "'" || first === '`')) {
      normalized = normalized.slice(1, -1).trim();
      continue;
    }
    break;
  }

  return normalized;
};

export const normalizeOrigin = (value: string) => {
  const url = new URL(value);
  const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
  const port = url.port || (url.protocol === 'https:' ? '443' : url.protocol === 'http:' ? '80' : '');

  return {
    protocol: url.protocol.toLowerCase(),
    hostname,
    port,
  };
};

export const isAllowedFormOrigin = (value: string) => {
  try {
    const candidate = normalizeOrigin(value);

    return ALLOWED_FORM_ORIGINS.some((allowedOrigin) => {
      const allowed = normalizeOrigin(allowedOrigin);
      return (
        candidate.protocol === allowed.protocol &&
        candidate.hostname === allowed.hostname &&
        candidate.port === allowed.port
      );
    });
  } catch {
    return false;
  }
};

const parseJson = async (response: Response) => {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
};

export async function POST(request: Request) {
  const isEnglish = request.headers.get('accept-language')?.toLowerCase().startsWith('en') ?? false;
  const localize = (polish: string, english: string) => (isEnglish ? english : polish);
  const apiKey = getEnvValue(process.env.BLOOMPIXEL_API_KEY);
  const endpoint = getEnvValue(process.env.BLOOMPIXEL_API_SEND_URL) || DEFAULT_FORM_ENDPOINT;
  const formOrigin = getEnvValue(process.env.BLOOMPIXEL_FORM_ORIGIN) || DEFAULT_FORM_ORIGIN;

  if (!apiKey) {
    return NextResponse.json(
      {
        success: false,
        error: localize(
          'Formularz jest chwilowo niedostępny. Spróbuj ponownie później.',
          'The form is temporarily unavailable. Please try again later.'
        ),
      },
      { status: 500 }
    );
  }

  let endpointUrl: URL;
  try {
    endpointUrl = new URL(endpoint);
    if (endpointUrl.protocol !== 'https:') throw new Error('Unsupported protocol');
  } catch {
    return NextResponse.json(
      { success: false, error: localize('Nieprawidłowa konfiguracja formularza.', 'The form configuration is invalid.') },
      { status: 500 }
    );
  }

  if (!isAllowedFormOrigin(formOrigin)) {
    return NextResponse.json(
      { success: false, error: localize('Nieprawidłowa konfiguracja domeny formularza.', 'The form domain is configured incorrectly.') },
      { status: 500 }
    );
  }

  let data: Partial<ContactPayload> | null = null;
  try {
    data = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: localize('Nieprawidłowy format danych.', 'Invalid request data format.') },
      { status: 400 }
    );
  }

  const name = String(data?.name ?? '').trim();
  const phone = String(data?.phone ?? '').trim();
  const email = String(data?.email ?? '').trim();
  const subject = String(data?.subject ?? '').trim();
  const message = String(data?.message ?? '').trim();

  const errors: Record<string, FieldErrorCode> = {};
  if (!name) errors.name = 'required';
  if (!phone) errors.phone = 'required';
  if (!email) errors.email = 'required';
  else if (!isEmail(email)) errors.email = 'invalid_email';
  if (!subject) errors.subject = 'required';
  if (!message) errors.message = 'required';

  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ success: false, errors }, { status: 400 });
  }

  try {
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: formOrigin,
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        name,
        email,
        message,
        phone,
        subject,
      }),
      cache: 'no-store',
    });
    const result = await parseJson(response);
    const succeeded =
      response.ok &&
      typeof result === 'object' &&
      result !== null &&
      'success' in result &&
      result.success === true;

    if (!succeeded) {
      return NextResponse.json(
        {
          success: false,
          error: localize(
            'Nie udało się wysłać wiadomości. Spróbuj ponownie.',
            'The message could not be sent. Please try again.'
          ),
        },
        { status: response.status >= 500 ? 502 : 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: localize(
          'Nie udało się połączyć z usługą formularza. Spróbuj ponownie później.',
          'Could not connect to the form service. Please try again later.'
        ),
      },
      { status: 502 }
    );
  }
}

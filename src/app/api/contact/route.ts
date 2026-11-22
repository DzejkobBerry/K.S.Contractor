import { NextResponse } from 'next/server';
import {
  BLOOMPIXEL_FORM_API_KEY,
  BLOOMPIXEL_FORM_ENDPOINT,
} from '../../../lib/bloompixelForm';

export const runtime = 'nodejs';

const FORM_ORIGIN = 'https://www.kscontractor.pl';

type ContactPayload = {
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  subject?: unknown;
  message?: unknown;
};

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export async function POST(request: Request) {
  const isEnglish = request.headers.get('accept-language')?.toLowerCase().startsWith('en') ?? false;
  const localize = (polish: string, english: string) => (isEnglish ? english : polish);

  let data: ContactPayload;
  try {
    data = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: localize('Nieprawidłowy format danych.', 'Invalid request data format.') },
      { status: 400 }
    );
  }

  const name = String(data.name ?? '').trim();
  const phone = String(data.phone ?? '').trim();
  const email = String(data.email ?? '').trim();
  const subject = String(data.subject ?? '').trim();
  const message = String(data.message ?? '').trim();
  const errors: Record<string, 'required' | 'invalid_email'> = {};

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
    const response = await fetch(BLOOMPIXEL_FORM_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: FORM_ORIGIN,
        'x-api-key': BLOOMPIXEL_FORM_API_KEY,
      },
      body: JSON.stringify({ name, email, message, phone, subject }),
      cache: 'no-store',
    });
    const result = (await response.json().catch(() => null)) as { success?: boolean } | null;

    if (!response.ok || result?.success !== true) {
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

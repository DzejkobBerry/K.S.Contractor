// @vitest-environment jsdom

import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContactForm } from './ContactForm';
import { isAllowedFormOrigin } from '../lib/bloompixelForm';

vi.mock('../context/LanguageContext', () => ({
  useLanguage: () => ({
    language: 'en',
    t: {
      contact: {
        form: {
          name: 'Name',
          phone: 'Phone',
          email: 'Email',
          subject: 'Service',
          message: 'Message',
          send: 'Send message',
          successTitle: 'Message sent',
          successSubtitle: 'We will contact you soon.',
          close: 'Close',
        },
      },
      services: {
        items: {
          tiles: 'Renovation',
          concreteFloor: 'Resin flooring',
          flooring: 'Flooring',
          painting: 'Painting',
        },
      },
    },
  }),
}));

const fillForm = async () => {
  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('John Smith'), 'Jan Kowalski');
  await user.type(screen.getByPlaceholderText('+48 000 000 000'), '+48 500 600 700');
  await user.type(screen.getByPlaceholderText('john@example.com'), 'jan@example.com');
  await user.selectOptions(screen.getByRole('combobox'), 'painting');
  await user.type(screen.getByPlaceholderText('Tell us briefly about your project...'), 'Please prepare a quote.');
  return user;
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

describe('ContactForm', () => {
  it('accepts only the configured origin after normalizing a leading www prefix', () => {
    expect(isAllowedFormOrigin('https://WWW.KSCONTRACTOR.PL')).toBe(true);
    expect(isAllowedFormOrigin('https://kscontractor.pl')).toBe(true);
    expect(isAllowedFormOrigin('http://kscontractor.pl')).toBe(false);
    expect(isAllowedFormOrigin('https://kscontractor.pl:444')).toBe(false);
    expect(isAllowedFormOrigin('https://form.kscontractor.pl')).toBe(false);
    expect(isAllowedFormOrigin('https://other-domain.pl')).toBe(false);
  });

  it('shows the sending state, maps all fields, and clears them after success=true', async () => {
    let resolveRequest!: (response: Response) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveRequest = resolve;
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<ContactForm />);
    const user = await fillForm();
    const submitButton = screen.getByRole('button', { name: /send message/i }) as HTMLButtonElement;
    await user.click(submitButton);

    expect(submitButton.disabled).toBe(true);
    expect(submitButton.textContent).toContain('Sending...');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, options] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://www.bloompixel.studio/api/forms/send');
    expect(options.method).toBe('POST');
    expect(options.mode).toBeUndefined();
    expect(options.headers).toEqual({
      'Content-Type': 'application/json',
      'x-api-key': 'bp_live_sgjp29ksxenwqp5d8ezg0tsx',
    });
    expect(JSON.parse(String(options.body))).toEqual({
      name: 'Jan Kowalski',
      phone: '+48 500 600 700',
      email: 'jan@example.com',
      subject: 'Painting',
      message: 'Please prepare a quote.',
    });

    resolveRequest({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    } as Response);

    await screen.findByRole('dialog');
    expect((screen.getByPlaceholderText('John Smith') as HTMLInputElement).value).toBe('');
    expect((screen.getByPlaceholderText('john@example.com') as HTMLInputElement).value).toBe('');
  });

  it('keeps the entered data when the request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ success: false, error: 'The message could not be sent.' }),
      } as Response)
    );

    render(<ContactForm />);
    const user = await fillForm();
    await user.click(screen.getByRole('button', { name: /send message/i }));

    await screen.findByText('The message could not be sent.');
    await waitFor(() => {
      expect((screen.getByRole('button', { name: /send message/i }) as HTMLButtonElement).disabled).toBe(false);
    });
    expect((screen.getByPlaceholderText('John Smith') as HTMLInputElement).value).toBe('Jan Kowalski');
    expect((screen.getByPlaceholderText('john@example.com') as HTMLInputElement).value).toBe('jan@example.com');
  });
});

// @vitest-environment jsdom

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider, useLanguage } from './LanguageContext';

const ContextProbe = () => {
  const { language, setLanguage, showModal } = useLanguage();

  return (
    <div>
      <span data-testid="language">{language}</span>
      <span data-testid="modal">{String(showModal)}</span>
      <button type="button" onClick={() => setLanguage('en')}>
        English
      </button>
    </div>
  );
};

describe('LanguageProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps language selection usable when mobile storage is unavailable', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });

    render(
      <LanguageProvider>
        <ContextProbe />
      </LanguageProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('modal').textContent).toBe('true'));
    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByTestId('language').textContent).toBe('en');
    expect(screen.getByTestId('modal').textContent).toBe('false');
  });
});

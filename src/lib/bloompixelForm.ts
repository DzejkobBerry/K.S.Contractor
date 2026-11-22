export const BLOOMPIXEL_FORM_ENDPOINT = 'https://www.bloompixel.studio/api/forms/send';
export const BLOOMPIXEL_FORM_API_KEY = 'bp_live_sgjp29ksxenwqp5d8ezg0tsx';

const ALLOWED_FORM_ORIGINS = [
  'https://www.kscontractor.pl',
  'https://kscontractor.pl',
] as const;

export const normalizeFormOrigin = (value: string) => {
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
    const candidate = normalizeFormOrigin(value);

    return ALLOWED_FORM_ORIGINS.some((allowedOrigin) => {
      const allowed = normalizeFormOrigin(allowedOrigin);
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

/** Removes control characters (CR/LF, etc.) from externally supplied text. */
export function stripControlChars(value: string): string {
  return value.replace(/\p{Cc}+/gu, ' ').trim();
}

/** `john.doe@example.com` -> `j***@example.com`, for logs. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return domain ? `${local.charAt(0)}***@${domain}` : '***';
}

/** Hides the e-mail address carried by a query string before logging a URL. */
export function redactUrl(url: string): string {
  return url.replace(/([?&]email=)[^&]*/gi, '$1***');
}

/** Removes control characters (CR/LF, etc.) from externally supplied text. */
export function stripControlChars(value: string): string {
  return value.replace(/\p{Cc}+/gu, ' ').trim();
}

/** `john.doe@example.com` -> `j***@example.com`, for logs. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return domain ? `${local.charAt(0)}***@${domain}` : '***';
}

/** Hides anything that looks like an address, URL-encoded or not. */
export function redactEmails(text: string): string {
  return text.replace(
    /[^\s/?&=:"'<>(),;]+(?:@|%40)[\p{L}\p{N}.-]+\.\p{L}{2,}/giu,
    '***',
  );
}

/** Hides e-mail addresses carried by a URL before it is logged or echoed. */
export function redactUrl(url: string): string {
  return redactEmails(url.replace(/([?&]email=)[^&]*/gi, '$1***'));
}

import { maskEmail, redactUrl, stripControlChars } from './sanitize';

describe('sanitize', () => {
  it('removes line breaks from external text', () => {
    expect(stripControlChars('TV\r\nBcc: x@y.z')).toBe('TV Bcc: x@y.z');
  });

  it('masks e-mail addresses', () => {
    expect(maskEmail('john@example.com')).toBe('j***@example.com');
  });

  it('redacts the e-mail query parameter', () => {
    expect(redactUrl('/alerts?email=a%40b.com&x=1')).toBe(
      '/alerts?email=***&x=1',
    );
  });
});

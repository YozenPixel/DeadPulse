/** Removes control characters (CR/LF, etc.) from externally supplied text. */
export function stripControlChars(value: string): string {
  return value.replace(/\p{Cc}+/gu, ' ').trim();
}

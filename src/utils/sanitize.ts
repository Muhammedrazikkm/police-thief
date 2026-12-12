/**
 * Sanitize user-provided display names by trimming whitespace,
 * collapsing repeated spaces, stripping control characters and HTML brackets.
 */
export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 24);
}

export function isValidDisplayName(name: string): boolean {
  const cleaned = sanitizeDisplayName(name);
  return cleaned.length >= 1 && cleaned.length <= 24;
}

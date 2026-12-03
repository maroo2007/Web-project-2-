import sanitizeHtml from 'sanitize-html';

// Free text written by staff is stored as plain text: every tag is stripped
// (master doc 13.3). Entities are decoded back so "A & B" stays readable, and
// stray angle brackets are dropped so nothing tag-like is ever stored.
export function cleanText(input: string): string {
  const stripped = sanitizeHtml(input, { allowedTags: [], allowedAttributes: {}, disallowedTagsMode: 'discard' });
  return stripped
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[<>]/g, '')
    .trim();
}

export function cleanOptional(input: string | undefined | null): string | null | undefined {
  if (input === undefined) return undefined;
  if (input === null) return null;
  const v = cleanText(input);
  return v.length ? v : null;
}

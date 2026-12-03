import { randomBytes } from 'node:crypto';

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function chunk(n: number): string {
  const bytes = randomBytes(n);
  let out = '';
  for (let i = 0; i < n; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

/** Certificate code such as MQ-7F3K-9Q2D. */
export function certificateCode(): string {
  return `MQ-${chunk(4)}-${chunk(4)}`;
}

import crypto from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { badRequest } from '../lib/errors.js';

// Cloud file uploads. In production artifact images go to Vercel Blob (object
// storage served from a CDN). Without a token (local dev, tests) files land in
// server/uploads so the flow can still be exercised end to end.

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Checks the real file signature, not only the declared MIME type.
function sniff(buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function storeArtifactImage({ museumId, artifactId, buffer }) {
  const type = sniff(buffer);
  if (!type) throw badRequest('Upload a JPEG, PNG or WebP image.');
  const name = `museums/${museumId}/artifacts/${artifactId}-${crypto.randomBytes(6).toString('hex')}.${TYPES[type]}`;

  if (config.blobToken) {
    const { put } = await import('@vercel/blob');
    const blob = await put(name, buffer, { access: 'public', contentType: type, token: config.blobToken });
    return blob.url;
  }

  const dir = path.resolve('uploads', path.dirname(name));
  await mkdir(dir, { recursive: true });
  await writeFile(path.resolve('uploads', name), buffer);
  return `/uploads/${name}`;
}

import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { StorageDriver, StoredFile, UploadOptions } from './types';

export const LOCAL_UPLOAD_DIR = path.resolve(__dirname, '../../uploads');

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Development-only fallback when Cloudinary is not configured. Files are served at /uploads. */
export function createLocalDriver(publicBaseUrl: string, root = LOCAL_UPLOAD_DIR): StorageDriver {
  return {
    name: 'local',
    async upload(buffer: Buffer, options: UploadOptions): Promise<StoredFile> {
      const folder = options.folder.replace(/[^a-zA-Z0-9/_-]/g, '');
      const file = `${randomUUID()}.${EXT[options.mimeType] ?? 'bin'}`;
      const dir = path.join(root, folder);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, file), buffer);
      const publicId = `local/${folder}/${file}`;
      return { url: `${publicBaseUrl}/uploads/${folder}/${file}`, publicId };
    },
    async remove(publicId: string) {
      if (!publicId.startsWith('local/')) return;
      const rel = publicId.slice('local/'.length);
      const target = path.resolve(root, rel);
      if (!target.startsWith(root)) return; // never leave the uploads folder
      await unlink(target).catch(() => undefined);
    },
  };
}

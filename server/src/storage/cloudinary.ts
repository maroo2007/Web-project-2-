import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import type { StorageDriver, StoredFile, UploadOptions } from './types';

/** Uploads through our server with the API secret; the browser never sees it (master doc 12.3). */
export function createCloudinaryDriver(config: { cloudName: string; apiKey: string; apiSecret: string }): StorageDriver {
  cloudinary.config({ cloud_name: config.cloudName, api_key: config.apiKey, api_secret: config.apiSecret, secure: true });
  return {
    name: 'cloudinary',
    upload(buffer: Buffer, options: UploadOptions): Promise<StoredFile> {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: options.folder, resource_type: 'image', overwrite: false },
          (err?: unknown, result?: UploadApiResponse) => {
            if (err || !result) return reject(err ?? new Error('Upload failed'));
            // f_auto,q_auto delivery transformation for responsive, compressed images.
            const url = result.secure_url.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
            resolve({ url, publicId: result.public_id });
          },
        );
        stream.end(buffer);
      });
    },
    async remove(publicId: string) {
      if (publicId.startsWith('seed/')) return; // seeded photos are static files, not in Cloudinary
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    },
  };
}

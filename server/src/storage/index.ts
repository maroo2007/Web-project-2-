import { apiPublicUrl, cloudinaryConfigured, env } from '../config/env';
import { logger } from '../lib/logger';
import { createCloudinaryDriver } from './cloudinary';
import { createLocalDriver } from './local';
import type { StorageDriver } from './types';

export type { StorageDriver, StoredFile } from './types';

export function createDefaultStorage(): StorageDriver {
  if (cloudinaryConfigured) {
    return createCloudinaryDriver({
      cloudName: env.CLOUDINARY_CLOUD_NAME!,
      apiKey: env.CLOUDINARY_API_KEY!,
      apiSecret: env.CLOUDINARY_API_SECRET!,
    });
  }
  // env validation already refuses production without Cloudinary.
  logger.warn('Cloudinary is not configured: uploads are stored on local disk in server/uploads (development only)');
  return createLocalDriver(apiPublicUrl);
}

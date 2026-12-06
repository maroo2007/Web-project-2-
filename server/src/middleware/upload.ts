import type { RequestHandler } from 'express';
import multer from 'multer';
import { AppError, badRequest } from '../lib/errors';
import { detectImageType } from '../lib/imageType';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const multerSingle = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
}).single('file');

/** multipart "file" (memory, 5 MB) + magic-byte check: JPEG, PNG or WebP only, else 415. */
export const imageUpload: RequestHandler[] = [
  multerSingle,
  (req, _res, next) => {
    if (!req.file) throw badRequest('Choose an image to upload', [{ path: 'file', message: 'Required' }]);
    const mime = detectImageType(req.file.buffer);
    if (!mime) throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Only JPEG, PNG or WebP images are allowed');
    req.imageMime = mime;
    next();
  },
];

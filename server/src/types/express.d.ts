import type { Role } from '@prisma/client';

export interface AuthUser {
  id: string;
  role: Role;
  displayName: string;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      /** Museum resolved and authorised by requireMuseumAccess. */
      museumId?: string;
      /** Image type detected from the uploaded file's magic bytes. */
      imageMime?: 'image/jpeg' | 'image/png' | 'image/webp';
    }
  }
}

export {};

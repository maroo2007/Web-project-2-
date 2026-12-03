export interface StoredFile {
  url: string;
  publicId: string;
}

export interface UploadOptions {
  /** Folder such as musequest/<museumId>/artifacts */
  folder: string;
  mimeType: string;
}

/** Where uploaded images live: Cloudinary in production, local disk in development. */
export interface StorageDriver {
  readonly name: string;
  upload(buffer: Buffer, options: UploadOptions): Promise<StoredFile>;
  remove(publicId: string): Promise<void>;
}

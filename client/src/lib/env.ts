// Isolated so tests can replace it (Jest cannot parse import.meta).
export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
export const SOCKET_URL: string = (import.meta.env.VITE_SOCKET_URL as string | undefined) || API_URL || '';

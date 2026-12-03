// Every expected failure is thrown as an AppError and turned into a JSON
// response by the central error handler in middleware/errorHandler.js.
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message, details) => new AppError(400, 'BAD_REQUEST', message, details);
export const unauthorized = (message = 'Sign in to continue.') => new AppError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'You do not have permission to do that.') =>
  new AppError(403, 'FORBIDDEN', message);
export const notFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found.`);
export const conflict = (message) => new AppError(409, 'CONFLICT', message);
export const tooMany = (retryAfterSec) =>
  new AppError(429, 'RATE_LIMITED', `Too many requests. Try again in ${retryAfterSec} seconds.`, { retryAfterSec });

// Wraps async route handlers so rejected promises reach the error handler.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

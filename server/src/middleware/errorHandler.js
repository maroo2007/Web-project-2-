import { AppError } from '../lib/errors.js';
import { config } from '../config.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}.`));
}

// Postgres error codes we translate into client errors instead of a 500.
const PG_ERRORS = {
  23505: [409, 'CONFLICT', 'That value is already taken.'],
  23503: [409, 'CONFLICT', 'That record is linked to something that does not exist or is still in use.'],
  23514: [400, 'BAD_REQUEST', 'A value is outside the allowed range.'],
  '22P02': [400, 'BAD_REQUEST', 'A value has the wrong format.'],
};

// Central error handler: every error leaves the API in one JSON shape,
// { error: { code, message, details? } }, with the matching HTTP status.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'The request body is not valid JSON.' } });
  }
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Images must be 4 MB or smaller.' } });
  }
  const pg = PG_ERRORS[err?.code];
  if (pg) return res.status(pg[0]).json({ error: { code: pg[1], message: pg[2] } });

  if (!config.isTest) console.error(`[${req.method} ${req.path}]`, err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' } });
}

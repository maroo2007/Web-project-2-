import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { isProd } from '../config/env';
import { AppError } from '../lib/errors';
import { logger } from '../lib/logger';
import { zodDetails } from './validate';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } });
};

type Body = { code: string; message: string; details?: { path: string; message: string }[] };

/** Centralized error handling (PDF 2.2): one place maps every error to the API error format. */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500;
  let body: Body = { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side' };

  if (err instanceof AppError) {
    status = err.status;
    body = { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) };
  } else if (err instanceof ZodError) {
    status = 400;
    body = { code: 'VALIDATION_ERROR', message: 'Invalid request', details: zodDetails(err) };
  } else if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      status = 413;
      body = { code: 'FILE_TOO_LARGE', message: 'The file is larger than 5 MB' };
    } else {
      status = 400;
      body = { code: 'UPLOAD_ERROR', message: 'Send one image in the "file" field' };
    }
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      status = 409;
      body = { code: 'CONFLICT', message: 'That already exists' };
    } else if (err.code === 'P2025') {
      status = 404;
      body = { code: 'NOT_FOUND', message: 'Not found' };
    } else if (err.code === 'P2003') {
      status = 409;
      body = { code: 'IN_USE', message: 'This is still referenced by other records' };
    }
  } else if (err && typeof err === 'object' && 'type' in err) {
    const t = (err as { type?: string }).type;
    if (t === 'entity.parse.failed') {
      status = 400;
      body = { code: 'INVALID_JSON', message: 'The request body is not valid JSON' };
    } else if (t === 'entity.too.large') {
      status = 413;
      body = { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large' };
    }
  }
  if (status === 500 && err && typeof err === 'object') {
    // http-errors style 4xx from Express internals (e.g. a missing static file).
    const s = (err as { status?: unknown; statusCode?: unknown }).status ?? (err as { statusCode?: unknown }).statusCode;
    if (typeof s === 'number' && s >= 400 && s < 500) {
      status = s;
      body = s === 404 ? { code: 'NOT_FOUND', message: 'Not found' } : { code: 'BAD_REQUEST', message: 'Bad request' };
    }
  }

  if (status >= 500) {
    logger.error({ err, method: req.method, url: req.originalUrl }, 'Unhandled error');
    // No stack traces or internals in production responses.
    if (!isProd && err instanceof Error) body.message = `${body.message}: ${err.message}`;
  }
  res.status(status).json({ error: body });
};

import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { db } from './db.js';
import { AppError, asyncHandler } from './lib/errors.js';
import { readUser } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { sanitizeBody } from './middleware/sanitize.js';
import { router as auth } from './routes/auth.js';
import { router as museums } from './routes/museums.js';
import { router as users } from './routes/users.js';
import { router as artifacts } from './routes/artifacts.js';
import { router as quests } from './routes/quests.js';
import { router as play } from './routes/play.js';
import { router as leaderboard } from './routes/leaderboard.js';
import { router as dashboard } from './routes/dashboard.js';
import { router as reports } from './routes/reports.js';
import { router as notifications } from './routes/notifications.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  // Strict CORS: only the configured front-end origins, with credentials.
  app.use(
    '/api',
    cors({
      origin(origin, cb) {
        if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
        cb(new AppError(403, 'CORS', 'This origin is not allowed to call the MuseQuest API.'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Defence in depth against CSRF on top of SameSite=Strict cookies:
  // a browser request that changes data must come from an allowed origin.
  app.use((req, _res, next) => {
    const origin = req.get('origin');
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !origin) return next();
    const host = `${req.protocol}://${req.get('host')}`;
    if (origin === host || config.corsOrigins.includes(origin)) return next();
    next(new AppError(403, 'CSRF', 'Request blocked: unexpected origin.'));
  });

  app.use(readUser);
  app.use(sanitizeBody);

  // Health check used by uptime monitoring and the CI smoke test.
  const health = asyncHandler(async (_req, res) => {
    const started = Date.now();
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ok', database: 'up', latencyMs: Date.now() - started, version: 'v1', time: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'down', version: 'v1', time: new Date().toISOString() });
    }
  });
  app.get('/api/health', health);

  const v1 = express.Router();
  v1.get('/health', health);
  v1.use(apiLimiter());
  v1.use('/auth', auth);
  v1.use('/museums', museums);
  v1.use('/users', users);
  v1.use('/leaderboard', leaderboard);
  v1.use('/play', play);
  v1.use('/notifications', notifications);
  v1.use('/dashboard', dashboard);
  v1.use('/', artifacts);
  v1.use('/', quests);
  v1.use('/', reports);
  app.use('/api/v1', v1);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}

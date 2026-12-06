import { readFileSync } from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { appVersion, env, swaggerEnabled } from './config/env';
import { globalLimiter } from './config/rateLimits';
import { setDeps, type Deps } from './deps';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { meRouter, questsRouter } from './modules/gameplay/gameplay.routes';
import { leaderboardRouter, museumsRouter } from './modules/museums/museums.routes';
import { staffRouter } from './modules/staff/staff.routes';
import { LOCAL_UPLOAD_DIR } from './storage/local';

const OPENAPI_PATH = path.resolve(__dirname, '../../docs/openapi.yaml');

function loadOpenApi(): object | null {
  for (const p of [OPENAPI_PATH, path.resolve(process.cwd(), 'docs/openapi.yaml'), path.resolve(process.cwd(), '../docs/openapi.yaml')]) {
    try {
      return YAML.parse(readFileSync(p, 'utf8')) as object;
    } catch {
      /* try the next location */
    }
  }
  return null;
}

/**
 * Request pipeline (master doc 9): helmet -> cors (allowlist) -> json (100kb) ->
 * cookies -> global rate limit -> /api/v1 routers -> notFound -> errorHandler.
 */
export function createApp(deps: Deps): Express {
  setDeps(deps);
  const app = express();
  // the number of proxies in front of the app, so rate limits see each visitor's real IP
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // No Origin header: same-origin, curl, health checks. Otherwise it must be allowlisted.
        if (!origin || env.CORS_ORIGINS.includes(origin.replace(/\/$/, ''))) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
      serializers: {
        req: (req: { method: string; url: string }) => ({ method: req.method, url: req.url }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Health check (exact path the course PDF names). Not rate limited.
  app.get('/api/health', async (_req, res) => {
    let db: 'ok' | 'error' = 'ok';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'error';
    }
    const jobs: 'ok' | 'error' = deps.jobs.isHealthy() ? 'ok' : 'error';
    const ok = db === 'ok' && jobs === 'ok';
    res.status(ok ? 200 : 503).json({
      status: ok ? 'ok' : 'error',
      db,
      jobs,
      uptimeSeconds: Math.round(process.uptime()),
      version: appVersion,
      time: new Date().toISOString(),
    });
  });

  if (swaggerEnabled) {
    const spec = loadOpenApi();
    if (spec) {
      app.use(
        '/api/docs',
        (_req: express.Request, res: express.Response, next: express.NextFunction) => {
          // Swagger UI needs inline styles and scripts; relax CSP for these pages only.
          res.setHeader(
            'Content-Security-Policy',
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
          );
          next();
        },
        swaggerUi.serve,
        swaggerUi.setup(spec, { customSiteTitle: 'MuseQuest API' }),
      );
      app.get('/api/openapi.yaml', (_req, res) => res.type('text/yaml').send(YAML.stringify(spec)));
    } else {
      logger.warn('docs/openapi.yaml not found; Swagger UI disabled');
    }
  }

  if (deps.storage.name === 'local') {
    // Development-only local uploads (Cloudinary replaces this in production).
    app.use(
      '/uploads',
      (_req, res, next) => {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        next();
      },
      express.static(LOCAL_UPLOAD_DIR, { fallthrough: false, index: false }),
    );
  }

  const v1 = express.Router();
  v1.use(globalLimiter);
  v1.use('/auth', authRouter);
  v1.use('/museums', museumsRouter);
  v1.use('/leaderboard', leaderboardRouter);
  v1.use('/quests', questsRouter);
  v1.use('/me', meRouter);
  v1.use('/staff', staffRouter);
  v1.use('/admin', adminRouter);
  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

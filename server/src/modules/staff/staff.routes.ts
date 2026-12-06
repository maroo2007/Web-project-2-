import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { authenticate, requireRole } from '../../middleware/auth';
import { analyticsRouter } from './analytics.routes';
import { artifactsRouter } from './artifacts.routes';
import { staffQuestsRouter } from './quests.routes';

// Every staff route: signed in, CURATOR or SUPER_ADMIN, then museum scoping per route.
export const staffRouter = Router();
staffRouter.use(authenticate, requireRole('CURATOR', 'SUPER_ADMIN'));

/** Museums the current curator runs (every museum for a super admin). */
staffRouter.get('/museums', async (req, res) => {
  const isAdmin = req.user!.role === 'SUPER_ADMIN';
  const museums = await prisma.museum.findMany({
    where: isAdmin ? {} : { curators: { some: { userId: req.user!.id } } },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, slug: true, city: true },
  });
  res.json({ data: museums });
});

staffRouter.use(artifactsRouter);
staffRouter.use(staffQuestsRouter);
staffRouter.use(analyticsRouter);

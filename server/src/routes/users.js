import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { getCache, setCache } from '../lib/cache.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const key = `users:dir:${q.toLowerCase()}`;
    const cached = getCache(key);
    if (cached) return res.json(cached);

    const users = await prisma.user.findMany({
      where: {
        role: { not: 'ADMIN' },
        accountStatus: 'APPROVED',
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { college: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        college: true,
        role: true,
        organizer: { select: { status: true, committeeName: true } },
        sponsor: { select: { status: true, companyName: true, industry: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });

    const payload = { users };
    setCache(key, payload, 30_000);
    res.json(payload);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load campus users.' });
  }
});

export default router;

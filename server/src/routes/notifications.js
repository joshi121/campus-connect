import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { delCache, getCache, setCache } from '../lib/cache.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const key = `notif:${req.user.id}`;
    const cached = getCache(key);
    if (cached) return res.json(cached);

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      prisma.notification.count({
        where: { userId: req.user.id, read: false },
      }),
    ]);

    const payload = { notifications, unreadCount };
    setCache(key, payload, 20_000);
    res.json(payload);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load notifications.' });
  }
});

router.patch('/read-all', async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, read: false },
      data: { read: true },
    });
    delCache(`notif:${req.user.id}`);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not update notifications.' });
  }
});

router.patch('/:id/read', async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.user.id },
      data: { read: true },
    });
    delCache(`notif:${req.user.id}`);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not update notification.' });
  }
});

export default router;

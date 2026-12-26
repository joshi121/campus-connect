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

    const rows = await prisma.$queryRaw`
      SELECT
        id,
        "userId",
        title,
        body,
        type,
        read,
        link,
        "createdAt",
        (SELECT COUNT(*)::int FROM "Notification" WHERE "userId" = ${req.user.id} AND read = false) AS "unreadCount"
      FROM "Notification"
      WHERE "userId" = ${req.user.id}
      ORDER BY "createdAt" DESC
      LIMIT 30
    `;

    const unreadCount = rows.length ? Number(rows[0].unreadCount || 0) : 0;
    const notifications = rows.map(({ unreadCount: _u, ...n }) => n);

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

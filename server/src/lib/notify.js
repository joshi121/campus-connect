import { prisma } from './prisma.js';
import { delCache } from './cache.js';

export async function notifyUser(userId, { title, body, type = 'INFO', link = null }) {
  try {
    delCache(`notif:${userId}`);
    return await prisma.notification.create({
      data: { userId, title, body, type, link },
    });
  } catch (e) {
    console.error('Notification error:', e);
    return null;
  }
}

export async function notifyAdmins({ title, body, type = 'INFO', link = '/dashboard' }) {
  try {
    const admins = await prisma.user.findMany({
      where: { role: 'ADMIN' },
      select: { id: true },
    });
    if (!admins.length) return;
    admins.forEach((a) => delCache(`notif:${a.id}`));
    await prisma.notification.createMany({
      data: admins.map((a) => ({ userId: a.id, title, body, type, link })),
    });
  } catch (e) {
    console.error('Admin notification error:', e);
  }
}

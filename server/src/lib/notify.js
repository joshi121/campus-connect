import { prisma } from './prisma.js';
import { delCache, getCache, setCache } from './cache.js';

const ADMIN_IDS_KEY = 'admins:ids';

export function invalidateAdminIdsCache() {
  delCache(ADMIN_IDS_KEY);
}

async function getAdminIds() {
  const cached = getCache(ADMIN_IDS_KEY);
  if (cached) return cached;
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    select: { id: true },
  });
  const ids = admins.map((a) => a.id);
  setCache(ADMIN_IDS_KEY, ids, 5 * 60_000);
  return ids;
}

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

export async function notifyUsers(userIds, { title, body, type = 'INFO', link = null }) {
  if (!userIds?.length) return;
  try {
    userIds.forEach((id) => delCache(`notif:${id}`));
    await prisma.notification.createMany({
      data: userIds.map((userId) => ({ userId, title, body, type, link })),
    });
  } catch (e) {
    console.error('Bulk notification error:', e);
  }
}

export async function notifyAdmins({ title, body, type = 'INFO', link = '/dashboard' }) {
  try {
    const adminIds = await getAdminIds();
    if (!adminIds.length) return;
    await notifyUsers(adminIds, { title, body, type, link });
  } catch (e) {
    console.error('Admin notification error:', e);
  }
}

// Fire-and-forget helper so HTTP responses don't wait on notification writes
export function runBackground(promise) {
  Promise.resolve(promise).catch((e) => console.error('Background task error:', e));
}

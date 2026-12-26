import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { getCache, setCache, delCache } from '../lib/cache.js';

export function invalidateUserCache(userId) {
  if (userId) delCache(`user:${userId}`);
}

export function isApprovedOrganizer(user) {
  return (
    user?.organizer?.status === 'APPROVED' ||
    (user?.role === 'ORGANIZER' && user?.accountStatus === 'APPROVED')
  );
}

export function isApprovedSponsor(user) {
  return (
    user?.sponsor?.status === 'APPROVED' ||
    (user?.role === 'SPONSOR' && user?.accountStatus === 'APPROVED')
  );
}

export async function requireAuth(req, res, next) {
  try {
    const token =
      req.cookies.cc_token || (req.headers.authorization || '').replace(/^Bearer /, '');
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const cacheKey = `user:${payload.id}`;
    let user = getCache(cacheKey);
    if (!user) {
      user = await prisma.user.findUnique({
        where: { id: payload.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          college: true,
          emailVerified: true,
          accountStatus: true,
          rejectionReason: true,
          organizer: true,
          sponsor: true,
        },
      });
      if (user) setCache(cacheKey, user, 30_000);
    }
    if (!user) return res.status(401).json({ message: 'Account not found.' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  }
}

export const allowRoles = (...roles) => (req, res, next) =>
  roles.includes(req.user.role)
    ? next()
    : res.status(403).json({ message: 'You do not have permission to do that.' });

export const requireOrganizer = (req, res, next) =>
  isApprovedOrganizer(req.user)
    ? next()
    : res.status(403).json({ message: 'Approved organizer access is required.' });

export const requireSponsor = (req, res, next) =>
  isApprovedSponsor(req.user)
    ? next()
    : res.status(403).json({ message: 'Approved sponsor access is required.' });

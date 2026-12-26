import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { requireAuth, allowRoles, invalidateUserCache } from '../middleware/auth.js';
import { invalidateAdminIdsCache, notifyUser, runBackground } from '../lib/notify.js';
import { delCache, delCachePrefix, getCache, setCache } from '../lib/cache.js';

const router = Router();
router.use(requireAuth, allowRoles('ADMIN'));

router.get('/overview', async (_req, res) => {
  try {
    const cached = getCache('admin:overview');
    if (cached) return res.json(cached);

    const [row] = await prisma.$queryRaw`
      SELECT
        (SELECT COUNT(*)::int FROM "User" WHERE role <> 'ADMIN') AS "totalUsers",
        (
          (SELECT COUNT(*)::int FROM "OrganizerProfile" WHERE status = 'PENDING') +
          (SELECT COUNT(*)::int FROM "SponsorProfile" WHERE status = 'PENDING')
        ) AS "pendingApprovals",
        (SELECT COUNT(*)::int FROM "Fest" WHERE status = 'PENDING_APPROVAL') AS "pendingFests",
        (SELECT COUNT(*)::int FROM "OrganizerProfile" WHERE status = 'APPROVED') AS "approvedOrganizers",
        (SELECT COUNT(*)::int FROM "SponsorProfile" WHERE status = 'APPROVED') AS "approvedSponsors",
        (SELECT COUNT(*)::int FROM "Fest" WHERE status = 'PUBLISHED') AS "publishedFests",
        (SELECT COUNT(*)::int FROM "Connection") AS "totalConnections"
    `;

    const payload = {
      stats: {
        totalUsers: Number(row?.totalUsers || 0),
        pendingApprovals: Number(row?.pendingApprovals || 0),
        pendingFests: Number(row?.pendingFests || 0),
        approvedOrganizers: Number(row?.approvedOrganizers || 0),
        approvedSponsors: Number(row?.approvedSponsors || 0),
        publishedFests: Number(row?.publishedFests || 0),
        totalConnections: Number(row?.totalConnections || 0),
      },
    };
    setCache('admin:overview', payload, 15_000);
    res.json(payload);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load admin overview.' });
  }
});

router.get('/requests', async (req, res) => {
  try {
    const status = ['PENDING', 'APPROVED', 'REJECTED'].includes(req.query.status)
      ? req.query.status
      : 'PENDING';

    const [organizers, sponsors] = await Promise.all([
      prisma.organizerProfile.findMany({
        where: { status },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              college: true,
              emailVerified: true,
              createdAt: true,
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.sponsorProfile.findMany({
        where: { status },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              college: true,
              emailVerified: true,
              createdAt: true,
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const requests = [
      ...organizers.map((o) => ({
        id: o.id,
        type: 'ORGANIZER',
        status: o.status,
        rejectionReason: o.rejectionReason,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
        user: o.user,
        profile: {
          committeeName: o.committeeName,
          phone: o.phone,
          description: o.description,
        },
      })),
      ...sponsors.map((s) => ({
        id: s.id,
        type: 'SPONSOR',
        status: s.status,
        rejectionReason: s.rejectionReason,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        user: s.user,
        profile: {
          companyName: s.companyName,
          logoUrl: s.logoUrl,
          registeredOffice: s.registeredOffice,
          gstNumber: s.gstNumber,
          industry: s.industry,
          website: s.website,
          phone: s.phone,
          budgetRange: s.budgetRange,
          preferredCategories: s.preferredCategories,
          description: s.description,
        },
      })),
    ].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json({ requests });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load verification requests.' });
  }
});

router.patch('/requests/:type/:id', async (req, res) => {
  try {
    const type = (req.params.type || '').toUpperCase();
    const { action, reason } = req.body;
    if (!['ORGANIZER', 'SPONSOR'].includes(type)) {
      return res.status(400).json({ message: 'Invalid application type.' });
    }
    if (!['APPROVE', 'REJECT'].includes(action)) {
      return res.status(400).json({ message: 'Action must be APPROVE or REJECT.' });
    }

    const status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const rejectionReason = action === 'REJECT' ? (reason || '').trim() || null : null;

    const updated =
      type === 'ORGANIZER'
        ? await prisma.organizerProfile.update({
            where: { id: req.params.id },
            data: { status, rejectionReason },
          })
        : await prisma.sponsorProfile.update({
            where: { id: req.params.id },
            data: { status, rejectionReason },
          });

    if (status === 'APPROVED') {
      await prisma.user.update({
        where: { id: updated.userId },
        data: { accountStatus: 'APPROVED', rejectionReason: null },
      });
    }

    const label = type === 'ORGANIZER' ? 'Organizer' : 'Sponsor';
    invalidateUserCache(updated.userId);
    delCache('admin:overview');
    if (type === 'SPONSOR') delCache('sponsors:approved');
    delCachePrefix('users:dir:');

    runBackground(
      notifyUser(updated.userId, {
        title: status === 'APPROVED' ? `${label} account approved` : `${label} request not approved`,
        body:
          status === 'APPROVED'
            ? `Your ${label} verification is approved! Your ${label} dashboard is now unlocked.`
            : rejectionReason || `Your ${label} request was not approved by the admin team.`,
        type: status === 'APPROVED' ? 'SUCCESS' : 'WARNING',
        link: '/dashboard',
      })
    );

    res.json({ request: updated });
  } catch (e) {
    if (e.code === 'P2025') {
      return res.status(404).json({ message: 'Account request not found.' });
    }
    console.error(e);
    res.status(500).json({ message: 'Could not update request.' });
  }
});

router.get('/fests', async (req, res) => {
  try {
    const status = ['PENDING_APPROVAL', 'PUBLISHED', 'REJECTED', 'DRAFT'].includes(req.query.status)
      ? req.query.status
      : 'PENDING_APPROVAL';

    const fests = await prisma.fest.findMany({
      where: { status },
      include: {
        organizer: { select: { id: true, name: true, email: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    res.json({ fests });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load fests for review.' });
  }
});

router.patch('/fests/:id', async (req, res) => {
  try {
    const { action, reason } = req.body;
    if (!['APPROVE', 'REJECT'].includes(action)) {
      return res.status(400).json({ message: 'Action must be APPROVE or REJECT.' });
    }

    const status = action === 'APPROVE' ? 'PUBLISHED' : 'REJECTED';
    const rejectionReason = action === 'REJECT' ? (reason || '').trim() || null : null;

    const fest = await prisma.fest.update({
      where: { id: req.params.id },
      data: { status, rejectionReason },
    });
    delCachePrefix('fests:');
    delCache('admin:overview');

    runBackground(
      notifyUser(fest.organizerId, {
        title: status === 'PUBLISHED' ? `Fest approved: ${fest.name}` : `Fest not approved: ${fest.name}`,
        body:
          status === 'PUBLISHED'
            ? `${fest.name} is now live in Explore Fests and visible to sponsors and attendees.`
            : rejectionReason || `${fest.name} was not approved by the admin team.`,
        type: status === 'PUBLISHED' ? 'SUCCESS' : 'WARNING',
        link: status === 'PUBLISHED' ? `/fest/${fest.slug}` : '/dashboard',
      })
    );

    res.json({ fest });
  } catch (e) {
    if (e.code === 'P2025') {
      return res.status(404).json({ message: 'Fest not found.' });
    }
    console.error(e);
    res.status(500).json({ message: 'Could not update fest status.' });
  }
});

router.delete('/fests/:id', async (req, res) => {
  try {
    await prisma.fest.delete({ where: { id: req.params.id } });
    delCachePrefix('fests:');
    delCache('admin:overview');
    res.json({ deleted: true, id: req.params.id });
  } catch (e) {
    if (e.code === 'P2025') {
      return res.status(404).json({ message: 'Fest not found.' });
    }
    console.error(e);
    res.status(500).json({ message: 'Could not delete fest.' });
  }
});

router.get('/sponsors', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const sponsors = await prisma.sponsorProfile.findMany({
      where: {
        status: 'APPROVED',
        ...(q
          ? {
              OR: [
                { companyName: { contains: q, mode: 'insensitive' } },
                { industry: { contains: q, mode: 'insensitive' } },
                { registeredOffice: { contains: q, mode: 'insensitive' } },
                { user: { name: { contains: q, mode: 'insensitive' } } },
                { user: { email: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        userId: true,
        companyName: true,
        logoUrl: true,
        registeredOffice: true,
        gstNumber: true,
        website: true,
        industry: true,
        phone: true,
        budgetRange: true,
        preferredCategories: true,
        description: true,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: Math.min(200, Math.max(1, Number(req.query.limit) || 100)),
    });

    res.json({
      sponsors: sponsors.map((s) => ({
        ...s,
        gstVerified: Boolean(s.gstNumber),
      })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load registered sponsors.' });
  }
});

router.delete('/sponsors/:id', async (req, res) => {
  try {
    const existing = await prisma.sponsorProfile.delete({
      where: { id: req.params.id },
      select: { id: true, userId: true, user: { select: { id: true, role: true } } },
    });

    if (existing.user?.role === 'SPONSOR') {
      await prisma.user.update({
        where: { id: existing.user.id },
        data: { role: 'USER' },
      });
    }
    invalidateUserCache(existing.userId);
    delCache('sponsors:approved');
    delCache('admin:overview');
    delCachePrefix('users:dir:');

    res.json({ deleted: true, id: existing.id });
  } catch (e) {
    if (e.code === 'P2025') {
      return res.status(404).json({ message: 'Sponsor profile not found.' });
    }
    console.error(e);
    res.status(500).json({ message: 'Could not delete sponsor profile.' });
  }
});

router.get('/users', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const role = ['USER', 'ORGANIZER', 'SPONSOR', 'ADMIN'].includes(req.query.role)
      ? req.query.role
      : undefined;

    const users = await prisma.user.findMany({
      where: {
        ...(role ? { role } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
                { college: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        college: true,
        emailVerified: true,
        accountStatus: true,
        createdAt: true,
        organizer: { select: { status: true, committeeName: true } },
        sponsor: { select: { status: true, companyName: true } },
        _count: { select: { fests: true, sentConnections: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(200, Math.max(1, Number(req.query.limit) || 100)),
    });

    res.json({ users });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load users.' });
  }
});

router.post('/users', async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role = 'USER',
      college = 'MNIT Jaipur',
      committeeName = '',
      companyName = '',
      industry = '',
      phone = '',
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    }
    if (!['USER', 'ORGANIZER', 'SPONSOR', 'ADMIN'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role.' });
    }

    const normalized = email.trim().toLowerCase();
    const exists = await prisma.user.findUnique({
      where: { email: normalized },
      select: { id: true },
    });
    if (exists) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalized,
        passwordHash: await bcrypt.hash(password, 10),
        role,
        college: (college || 'MNIT Jaipur').trim(),
        emailVerified: true,
        accountStatus: 'APPROVED',
        ...(role === 'ORGANIZER'
          ? {
              organizer: {
                create: {
                  committeeName: committeeName.trim(),
                  phone: phone.trim(),
                  status: 'APPROVED',
                },
              },
            }
          : {}),
        ...(role === 'SPONSOR'
          ? {
              sponsor: {
                create: {
                  companyName: companyName.trim(),
                  industry: industry.trim(),
                  phone: phone.trim(),
                  status: 'APPROVED',
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        college: true,
        accountStatus: true,
        createdAt: true,
      },
    });

    delCache('admin:overview');
    delCachePrefix('users:dir:');
    if (role === 'SPONSOR') delCache('sponsors:approved');
    if (role === 'ADMIN') invalidateAdminIdsCache();

    res.status(201).json({ user });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not create user.' });
  }
});

router.delete('/users/:id', async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own active admin account.' });
    }
    const deleted = await prisma.user.delete({
      where: { id: req.params.id },
      select: { id: true, role: true },
    });
    invalidateUserCache(deleted.id);
    delCache('admin:overview');
    delCachePrefix('fests:');
    delCachePrefix('users:dir:');
    delCache('sponsors:approved');
    if (deleted.role === 'ADMIN') invalidateAdminIdsCache();
    res.json({ deleted: true, id: deleted.id });
  } catch (e) {
    if (e.code === 'P2025') {
      return res.status(404).json({ message: 'User not found.' });
    }
    console.error(e);
    res.status(500).json({ message: 'Could not delete user.' });
  }
});

export default router;

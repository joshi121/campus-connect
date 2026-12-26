import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { requireAuth, allowRoles, invalidateUserCache } from '../middleware/auth.js';
import { notifyUser } from '../lib/notify.js';
import { delCache, delCachePrefix } from '../lib/cache.js';

const router = Router();
router.use(requireAuth, allowRoles('ADMIN'));

router.get('/overview', async (_req, res) => {
  try {
    const [
      totalUsers,
      pendingOrganizers,
      pendingSponsors,
      pendingFests,
      approvedOrganizers,
      approvedSponsors,
      publishedFests,
      totalConnections,
    ] = await Promise.all([
      prisma.user.count({ where: { role: { not: 'ADMIN' } } }),
      prisma.organizerProfile.count({ where: { status: 'PENDING' } }),
      prisma.sponsorProfile.count({ where: { status: 'PENDING' } }),
      prisma.fest.count({ where: { status: 'PENDING_APPROVAL' } }),
      prisma.organizerProfile.count({ where: { status: 'APPROVED' } }),
      prisma.sponsorProfile.count({ where: { status: 'APPROVED' } }),
      prisma.fest.count({ where: { status: 'PUBLISHED' } }),
      prisma.connection.count(),
    ]);

    res.json({
      stats: {
        totalUsers,
        pendingApprovals: pendingOrganizers + pendingSponsors,
        pendingFests,
        approvedOrganizers,
        approvedSponsors,
        publishedFests,
        totalConnections,
      },
    });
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

    let updated;
    if (type === 'ORGANIZER') {
      const existing = await prisma.organizerProfile.findUnique({ where: { id: req.params.id } });
      if (!existing) return res.status(404).json({ message: 'Organizer request not found.' });
      updated = await prisma.organizerProfile.update({
        where: { id: existing.id },
        data: { status, rejectionReason },
      });
    } else {
      const existing = await prisma.sponsorProfile.findUnique({ where: { id: req.params.id } });
      if (!existing) return res.status(404).json({ message: 'Sponsor request not found.' });
      updated = await prisma.sponsorProfile.update({
        where: { id: existing.id },
        data: { status, rejectionReason },
      });
    }

    if (status === 'APPROVED') {
      await prisma.user.update({
        where: { id: updated.userId },
        data: { accountStatus: 'APPROVED', rejectionReason: null },
      });
    }

    const label = type === 'ORGANIZER' ? 'Organizer' : 'Sponsor';
    invalidateUserCache(updated.userId);
    if (type === 'SPONSOR') delCache('sponsors:approved');
    await notifyUser(updated.userId, {
      title: status === 'APPROVED' ? `${label} account approved` : `${label} request not approved`,
      body:
        status === 'APPROVED'
          ? `Your ${label} verification is approved! Your ${label} dashboard is now unlocked.`
          : rejectionReason || `Your ${label} request was not approved by the admin team.`,
      type: status === 'APPROVED' ? 'SUCCESS' : 'WARNING',
      link: '/dashboard',
    });

    res.json({ request: updated });
  } catch (e) {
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
    const existing = await prisma.fest.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ message: 'Fest not found.' });

    const status = action === 'APPROVE' ? 'PUBLISHED' : 'REJECTED';
    const rejectionReason = action === 'REJECT' ? (reason || '').trim() || null : null;

    const fest = await prisma.fest.update({
      where: { id: existing.id },
      data: { status, rejectionReason },
    });
    delCachePrefix('fests:');

    await notifyUser(existing.organizerId, {
      title: status === 'PUBLISHED' ? `Fest approved: ${fest.name}` : `Fest not approved: ${fest.name}`,
      body:
        status === 'PUBLISHED'
          ? `${fest.name} is now live in Explore Fests and visible to sponsors and attendees.`
          : rejectionReason || `${fest.name} was not approved by the admin team.`,
      type: status === 'PUBLISHED' ? 'SUCCESS' : 'WARNING',
      link: status === 'PUBLISHED' ? `/fest/${fest.slug}` : '/dashboard',
    });

    res.json({ fest });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not update fest status.' });
  }
});

router.delete('/fests/:id', async (req, res) => {
  try {
    const existing = await prisma.fest.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ message: 'Fest not found.' });
    await prisma.fest.delete({ where: { id: existing.id } });
    delCachePrefix('fests:');
    res.json({ deleted: true, id: existing.id });
  } catch (e) {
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
    const existing = await prisma.sponsorProfile.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, role: true } } },
    });
    if (!existing) return res.status(404).json({ message: 'Sponsor profile not found.' });

    await prisma.sponsorProfile.delete({ where: { id: existing.id } });
    if (existing.user?.role === 'SPONSOR') {
      await prisma.user.update({
        where: { id: existing.user.id },
        data: { role: 'USER' },
      });
    }
    invalidateUserCache(existing.userId);
    delCache('sponsors:approved');

    res.json({ deleted: true, id: existing.id });
  } catch (e) {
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
    const exists = await prisma.user.findUnique({ where: { email: normalized } });
    if (exists) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalized,
        passwordHash: await bcrypt.hash(password, 12),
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
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }
    await prisma.user.delete({ where: { id: target.id } });
    invalidateUserCache(target.id);
    delCachePrefix('fests:');
    delCache('sponsors:approved');
    res.json({ deleted: true, id: target.id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not delete user.' });
  }
});

export default router;

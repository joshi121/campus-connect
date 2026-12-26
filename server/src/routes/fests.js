import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireOrganizer } from '../middleware/auth.js';
import { notifyAdmins, notifyUser, notifyUsers, runBackground } from '../lib/notify.js';
import { getCache, setCache, delCache, delCachePrefix } from '../lib/cache.js';

const router = Router();
const slugify = (s) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

function cleanTiers(tiers) {
  if (!Array.isArray(tiers)) return [];
  return tiers
    .filter((t) => t && String(t.tier || '').trim())
    .map((t) => ({
      tier: String(t.tier).trim(),
      askPrice: Number(t.askPrice) || 0,
      notes: String(t.notes || '').trim(),
    }));
}

const festCardSelect = {
  id: true,
  name: true,
  slug: true,
  college: true,
  affiliationType: true,
  category: true,
  venue: true,
  expectedFootfall: true,
  description: true,
  city: true,
  startDate: true,
  endDate: true,
  logoUrl: true,
  posterUrl: true,
  sponsorshipTiers: true,
  organizerId: true,
  _count: { select: { events: true, followers: true } },
  organizer: { select: { name: true } },
};

router.get('/', async (req, res) => {
  const { q } = req.query;
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 60));
  const cacheKey = `fests:list:${limit}:${(q || '').trim().toLowerCase()}`;
  res.set('Cache-Control', 'public, max-age=30');
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  const fests = await prisma.fest.findMany({
    where: {
      status: 'PUBLISHED',
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { college: { contains: q, mode: 'insensitive' } },
              { city: { contains: q, mode: 'insensitive' } },
              { category: { contains: q, mode: 'insensitive' } },
              { venue: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    select: festCardSelect,
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  const payload = { fests };
  setCache(cacheKey, payload, 60_000);
  res.json(payload);
});

router.get('/upcoming', async (_req, res) => {
  try {
    res.set('Cache-Control', 'public, max-age=30');
    const cached = getCache('fests:upcoming');
    if (cached) return res.json(cached);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const in30Days = new Date(startOfToday.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [fests, events] = await Promise.all([
      prisma.fest.findMany({
        where: {
          status: 'PUBLISHED',
          startDate: { gte: startOfToday, lte: in30Days },
        },
        select: festCardSelect,
        orderBy: { startDate: 'asc' },
      }),
      prisma.event.findMany({
        where: {
          startsAt: { gte: startOfToday, lte: in30Days },
          fest: { status: 'PUBLISHED' },
        },
        include: {
          fest: { select: { id: true, name: true, slug: true, college: true, city: true } },
        },
        orderBy: { startsAt: 'asc' },
      }),
    ]);

    const payload = { fests, events };
    setCache('fests:upcoming', payload, 60_000);
    res.json(payload);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load upcoming fests.' });
  }
});

router.get('/mine', requireAuth, requireOrganizer, async (req, res) => {
  const fests = await prisma.fest.findMany({
    where: { organizerId: req.user.id },
    include: { _count: { select: { events: true, followers: true } } },
    orderBy: { updatedAt: 'desc' },
  });
  res.json({ fests });
});

router.get('/following', requireAuth, async (req, res) => {
  const key = `fests:following:${req.user.id}`;
  const cached = getCache(key);
  if (cached) return res.json(cached);

  const rows = await prisma.festFollower.findMany({
    where: { userId: req.user.id, fest: { status: 'PUBLISHED' } },
    include: {
      fest: {
        select: {
          ...festCardSelect,
          announcements: { orderBy: { createdAt: 'desc' }, take: 3 },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  const payload = { fests: rows.map((r) => r.fest) };
  setCache(key, payload, 30_000);
  res.json(payload);
});

router.post('/', requireAuth, requireOrganizer, async (req, res) => {
  try {
    const {
      name,
      description,
      college = 'MNIT Jaipur',
      affiliationType = 'COLLEGE',
      category = '',
      venue = '',
      expectedFootfall,
      city = 'Jaipur',
      startDate,
      endDate,
      logoUrl,
      posterUrl,
      promoVideoUrl,
      brochureUrl,
      galleryUrls = [],
      sponsorshipTiers = [],
    } = req.body;

    if (!name || !description) {
      return res.status(400).json({ message: 'Fest name and description are required.' });
    }

    let slug = slugify(name);
    const [duplicatePending, existingSlug] = await Promise.all([
      prisma.fest.findFirst({
        where: {
          organizerId: req.user.id,
          name: { equals: name.trim(), mode: 'insensitive' },
          status: 'PENDING_APPROVAL',
        },
        select: { id: true },
      }),
      prisma.fest.findUnique({ where: { slug }, select: { id: true } }),
    ]);

    if (duplicatePending) {
      return res.status(409).json({
        message: 'This fest is already submitted and pending admin approval.',
      });
    }
    if (existingSlug) {
      slug += `-${Date.now().toString().slice(-5)}`;
    }

    const mediaCover = logoUrl || posterUrl || null;
    const fest = await prisma.fest.create({
      data: {
        name: name.trim(),
        slug,
        description: description.trim(),
        college:
          affiliationType === 'PRIVATE'
            ? college?.trim() || 'Private Organization'
            : college?.trim() || 'MNIT Jaipur',
        affiliationType: affiliationType === 'PRIVATE' ? 'PRIVATE' : 'COLLEGE',
        category: (category || '').trim() || null,
        venue: (venue || '').trim() || null,
        expectedFootfall: expectedFootfall ? Number(expectedFootfall) : null,
        city: (city || 'Jaipur').trim(),
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        logoUrl: mediaCover,
        posterUrl: posterUrl || mediaCover,
        promoVideoUrl: promoVideoUrl || null,
        brochureUrl: brochureUrl || null,
        galleryUrls: Array.isArray(galleryUrls) ? galleryUrls.filter(Boolean) : [],
        sponsorshipTiers: cleanTiers(sponsorshipTiers),
        status: 'PENDING_APPROVAL',
        organizerId: req.user.id,
      },
    });

    delCache('admin:overview');
    runBackground(
      Promise.all([
        notifyUser(req.user.id, {
          title: `Fest submitted: ${fest.name}`,
          body: 'Your fest details are under admin review. Once approved, it will appear in Explore Fests.',
          type: 'INFO',
          link: '/dashboard',
        }),
        notifyAdmins({
          title: `New fest pending approval: ${fest.name}`,
          body: `${req.user.name} submitted ${fest.name} (${fest.category || 'Fest'}, footfall: ${fest.expectedFootfall || 'N/A'}) for review.`,
          type: 'INFO',
          link: '/dashboard',
        }),
      ])
    );

    res.status(201).json({ fest });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not create fest.' });
  }
});

router.get('/:slug', async (req, res) => {
  const cacheKey = `fests:slug:${req.params.slug}`;
  res.set('Cache-Control', 'public, max-age=30');
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  const fest = await prisma.fest.findUnique({
    where: { slug: req.params.slug },
    include: {
      events: { orderBy: { startsAt: 'asc' } },
      announcements: { orderBy: { createdAt: 'desc' } },
      organizer: { select: { name: true } },
      _count: { select: { followers: true } },
    },
  });
  if (!fest || fest.status !== 'PUBLISHED') {
    return res.status(404).json({ message: 'Fest not found.' });
  }

  const payload = { fest };
  setCache(cacheKey, payload, 60_000);
  res.json(payload);
});

router.patch('/:id', requireAuth, requireOrganizer, async (req, res) => {
  const current = await prisma.fest.findUnique({
    where: { id: req.params.id },
    select: { id: true, organizerId: true },
  });
  if (!current || current.organizerId !== req.user.id) {
    return res.status(404).json({ message: 'Fest not found.' });
  }

  const allowed = [
    'name',
    'description',
    'college',
    'affiliationType',
    'category',
    'venue',
    'city',
    'logoUrl',
    'posterUrl',
    'promoVideoUrl',
    'brochureUrl',
  ];
  const data = Object.fromEntries(
    Object.entries(req.body).filter(([k]) => allowed.includes(k))
  );
  if (req.body.expectedFootfall !== undefined) {
    data.expectedFootfall = req.body.expectedFootfall ? Number(req.body.expectedFootfall) : null;
  }
  if (Array.isArray(req.body.galleryUrls)) {
    data.galleryUrls = req.body.galleryUrls.filter(Boolean);
  }
  if (Array.isArray(req.body.sponsorshipTiers)) {
    data.sponsorshipTiers = cleanTiers(req.body.sponsorshipTiers);
  }
  for (const k of ['startDate', 'endDate']) {
    if (req.body[k] !== undefined) data[k] = req.body[k] ? new Date(req.body[k]) : null;
  }
  if (req.body.status === 'DRAFT' || req.body.status === 'PENDING_APPROVAL') {
    data.status = req.body.status;
    if (req.body.status === 'PENDING_APPROVAL') data.rejectionReason = null;
  }

  const fest = await prisma.fest.update({ where: { id: current.id }, data });
  delCachePrefix('fests:');
  delCache('admin:overview');
  if (req.body.status === 'PENDING_APPROVAL') {
    runBackground(
      notifyAdmins({
        title: `Fest submitted for review: ${fest.name}`,
        body: `${req.user.name} submitted ${fest.name} for admin approval.`,
        type: 'INFO',
        link: '/dashboard',
      })
    );
  }
  res.json({ fest });
});

router.delete('/:id', requireAuth, requireOrganizer, async (req, res) => {
  const current = await prisma.fest.findUnique({
    where: { id: req.params.id },
    select: { id: true, organizerId: true },
  });
  if (!current || current.organizerId !== req.user.id) {
    return res.status(404).json({ message: 'Fest not found.' });
  }
  await prisma.fest.delete({ where: { id: current.id } });
  delCachePrefix('fests:');
  delCache('admin:overview');
  res.json({ deleted: true, id: current.id });
});

router.post('/:id/events', requireAuth, requireOrganizer, async (req, res) => {
  const fest = await prisma.fest.findFirst({
    where: { id: req.params.id, organizerId: req.user.id },
    select: { id: true, slug: true },
  });
  if (!fest) return res.status(404).json({ message: 'Fest not found.' });
  const { name, description, category, venue, startsAt, performers = [], passInfo } = req.body;
  if (!name) return res.status(400).json({ message: 'Event name is required.' });
  const event = await prisma.event.create({
    data: {
      festId: fest.id,
      name,
      description,
      category,
      venue,
      startsAt: startsAt ? new Date(startsAt) : null,
      performers,
      passInfo,
    },
  });
  delCache(`fests:slug:${fest.slug}`);
  delCache('fests:upcoming');
  res.status(201).json({ event });
});

router.post('/:id/announcements', requireAuth, requireOrganizer, async (req, res) => {
  const fest = await prisma.fest.findFirst({
    where: { id: req.params.id, organizerId: req.user.id },
    select: { id: true, name: true, slug: true },
  });
  if (!fest) return res.status(404).json({ message: 'Fest not found.' });
  const { title, body } = req.body;
  if (!title || !body) {
    return res.status(400).json({ message: 'Title and message are required.' });
  }
  const announcement = await prisma.announcement.create({
    data: { festId: fest.id, title, body },
  });
  delCache(`fests:slug:${fest.slug}`);

  runBackground(
    prisma.festFollower
      .findMany({ where: { festId: fest.id }, select: { userId: true } })
      .then((followers) =>
        notifyUsers(
          followers.map((f) => f.userId),
          {
            title: `${fest.name}: ${title}`,
            body,
            type: 'INFO',
            link: `/fest/${fest.slug}`,
          }
        )
      )
  );
  res.status(201).json({ announcement });
});

router.post('/:id/follow', requireAuth, async (req, res) => {
  try {
    await prisma.festFollower.create({ data: { festId: req.params.id, userId: req.user.id } });
    delCache(`fests:following:${req.user.id}`);
    res.json({ following: true });
  } catch {
    res.status(409).json({ message: 'You already follow this fest.' });
  }
});

router.delete('/:id/follow', requireAuth, async (req, res) => {
  await prisma.festFollower.deleteMany({
    where: { festId: req.params.id, userId: req.user.id },
  });
  delCache(`fests:following:${req.user.id}`);
  res.json({ following: false });
});

export default router;

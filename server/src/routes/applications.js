import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, invalidateUserCache } from '../middleware/auth.js';
import { notifyAdmins, notifyUser, runBackground } from '../lib/notify.js';
import { delCache } from '../lib/cache.js';

const router = Router();
router.use(requireAuth);

router.post('/organizer', async (req, res) => {
  try {
    const { committeeName, phone, description, college } = req.body;
    if (!committeeName || !phone) {
      return res.status(400).json({ message: 'Committee / fest name and phone are required.' });
    }

    const existing = await prisma.organizerProfile.findUnique({
      where: { userId: req.user.id },
      select: { status: true },
    });
    if (existing?.status === 'APPROVED') {
      return res.status(400).json({ message: 'You are already approved as an Organizer.' });
    }
    if (existing?.status === 'PENDING') {
      return res.status(409).json({ message: 'Your Organizer request is already pending admin review.' });
    }

    const [, organizer] = await Promise.all([
      college
        ? prisma.user.update({ where: { id: req.user.id }, data: { college: college.trim() } })
        : Promise.resolve(),
      prisma.organizerProfile.upsert({
        where: { userId: req.user.id },
        update: {
          committeeName: committeeName.trim(),
          phone: phone.trim(),
          description: (description || '').trim(),
          status: 'PENDING',
          rejectionReason: null,
        },
        create: {
          userId: req.user.id,
          committeeName: committeeName.trim(),
          phone: phone.trim(),
          description: (description || '').trim(),
          status: 'PENDING',
        },
      }),
    ]);

    invalidateUserCache(req.user.id);
    delCache('admin:overview');
    runBackground(
      Promise.all([
        notifyUser(req.user.id, {
          title: 'Organizer request submitted',
          body: 'We will review your request and once verified by our team we will list you as Organizer.',
          type: 'INFO',
          link: '/dashboard',
        }),
        notifyAdmins({
          title: 'New Organizer request',
          body: `${req.user.name} (${committeeName.trim()}) applied for Organizer verification.`,
          type: 'INFO',
          link: '/dashboard',
        }),
      ])
    );

    res.status(201).json({ organizer });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not submit organizer application.' });
  }
});

router.post('/sponsor', async (req, res) => {
  try {
    const {
      companyName,
      logoUrl,
      registeredOffice,
      gstNumber,
      industry,
      website,
      phone,
      budgetRange,
      preferredCategories = [],
      description,
    } = req.body;
    if (!companyName || !phone) {
      return res.status(400).json({ message: 'Company name and phone are required.' });
    }

    const existing = await prisma.sponsorProfile.findUnique({
      where: { userId: req.user.id },
      select: { status: true },
    });
    if (existing?.status === 'APPROVED') {
      return res.status(400).json({ message: 'You are already approved as a Sponsor.' });
    }
    if (existing?.status === 'PENDING') {
      return res.status(409).json({ message: 'Your Sponsor request is already pending admin review.' });
    }

    const cleanCategories = Array.isArray(preferredCategories)
      ? preferredCategories.map((c) => String(c).trim()).filter(Boolean)
      : [];

    const sponsor = await prisma.sponsorProfile.upsert({
      where: { userId: req.user.id },
      update: {
        companyName: companyName.trim(),
        logoUrl: (logoUrl || '').trim() || null,
        registeredOffice: (registeredOffice || '').trim() || null,
        gstNumber: (gstNumber || '').trim().toUpperCase() || null,
        industry: (industry || '').trim(),
        website: (website || '').trim(),
        phone: phone.trim(),
        budgetRange: (budgetRange || '').trim() || null,
        preferredCategories: cleanCategories,
        description: (description || '').trim(),
        status: 'PENDING',
        rejectionReason: null,
      },
      create: {
        userId: req.user.id,
        companyName: companyName.trim(),
        logoUrl: (logoUrl || '').trim() || null,
        registeredOffice: (registeredOffice || '').trim() || null,
        gstNumber: (gstNumber || '').trim().toUpperCase() || null,
        industry: (industry || '').trim(),
        website: (website || '').trim(),
        phone: phone.trim(),
        budgetRange: (budgetRange || '').trim() || null,
        preferredCategories: cleanCategories,
        description: (description || '').trim(),
        status: 'PENDING',
      },
    });

    invalidateUserCache(req.user.id);
    delCache('admin:overview');
    runBackground(
      Promise.all([
        notifyUser(req.user.id, {
          title: 'Sponsor request submitted',
          body: 'We will review your request and once verified by our team we will list you as Sponsor.',
          type: 'INFO',
          link: '/dashboard',
        }),
        notifyAdmins({
          title: 'New Sponsor request',
          body: `${req.user.name} (${companyName.trim()}) applied for Sponsor verification.`,
          type: 'INFO',
          link: '/dashboard',
        }),
      ])
    );

    res.status(201).json({ sponsor });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not submit sponsor application.' });
  }
});

export default router;

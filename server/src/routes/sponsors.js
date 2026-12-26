import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { getCache, setCache } from '../lib/cache.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const cached = getCache('sponsors:approved');
    if (cached) return res.json(cached);

    const sponsors = await prisma.sponsorProfile.findMany({
      where: { status: 'APPROVED' },
      select: {
        id: true,
        userId: true,
        companyName: true,
        logoUrl: true,
        registeredOffice: true,
        gstNumber: true,
        website: true,
        industry: true,
        budgetRange: true,
        preferredCategories: true,
        description: true,
        user: { select: { name: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const payload = {
      sponsors: sponsors.map((s) => ({
        ...s,
        gstVerified: Boolean(s.gstNumber),
      })),
    };
    setCache('sponsors:approved', payload, 60_000);
    res.json(payload);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load verified sponsors.' });
  }
});

export default router;

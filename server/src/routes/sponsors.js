import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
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

    res.json({
      sponsors: sponsors.map((s) => ({
        ...s,
        gstVerified: Boolean(s.gstNumber),
      })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not load verified sponsors.' });
  }
});

export default router;

import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  requireAuth,
  requireOrganizer,
  requireSponsor,
  isApprovedOrganizer,
  isApprovedSponsor,
} from '../middleware/auth.js';
import { notifyUser, runBackground } from '../lib/notify.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const canOrg = isApprovedOrganizer(req.user);
  const canSponsor = isApprovedSponsor(req.user);
  if (!canOrg && !canSponsor) {
    return res.status(403).json({ message: 'Approved organizer or sponsor access is required.' });
  }

  const mode = req.query.as;
  let where;
  if (mode === 'sponsor' && canSponsor) {
    where = { sponsorId: req.user.id };
  } else if (mode === 'organizer' && canOrg) {
    where = { organizerId: req.user.id };
  } else if (canOrg && !canSponsor) {
    where = { organizerId: req.user.id };
  } else if (canSponsor && !canOrg) {
    where = { sponsorId: req.user.id };
  } else {
    where = { OR: [{ sponsorId: req.user.id }, { organizerId: req.user.id }] };
  }

  const connections = await prisma.connection.findMany({
    where,
    include: {
      fest: { select: { id: true, name: true, slug: true, college: true } },
      sponsor: {
        select: {
          name: true,
          email: true,
          sponsor: { select: { companyName: true, industry: true, phone: true, website: true } },
        },
      },
      organizer: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ connections });
});

router.post('/', requireAuth, requireSponsor, async (req, res) => {
  try {
    const { festId, message } = req.body;
    const fest = await prisma.fest.findFirst({
      where: { id: festId, status: 'PUBLISHED' },
      select: { id: true, name: true, organizerId: true },
    });
    if (!fest) return res.status(404).json({ message: 'Published fest not found.' });
    if (fest.organizerId === req.user.id) {
      return res.status(400).json({ message: 'You cannot request a connection with your own fest.' });
    }

    const connection = await prisma.connection.create({
      data: { festId, sponsorId: req.user.id, organizerId: fest.organizerId, message },
    });

    const company = req.user.sponsor?.companyName || req.user.name;
    runBackground(
      notifyUser(fest.organizerId, {
        title: `New sponsor pitch for ${fest.name}`,
        body: `${company} sent a sponsorship connection request.`,
        type: 'INFO',
        link: '/dashboard',
      })
    );

    res.status(201).json({ connection });
  } catch (e) {
    if (e.code === 'P2002') {
      return res.status(409).json({ message: 'You have already contacted this fest.' });
    }
    console.error(e);
    res.status(500).json({ message: 'Could not send request.' });
  }
});

router.patch('/:id', requireAuth, requireOrganizer, async (req, res) => {
  const { status } = req.body;
  if (!['ACCEPTED', 'REJECTED'].includes(status)) {
    return res.status(400).json({ message: 'Invalid request status.' });
  }
  const connection = await prisma.connection.findFirst({
    where: { id: req.params.id, organizerId: req.user.id },
    select: { id: true, sponsorId: true, fest: { select: { name: true } } },
  });
  if (!connection) return res.status(404).json({ message: 'Request not found.' });

  const updated = await prisma.connection.update({
    where: { id: connection.id },
    data: { status },
  });

  runBackground(
    notifyUser(connection.sponsorId, {
      title: `Pitch ${status.toLowerCase()} for ${connection.fest.name}`,
      body:
        status === 'ACCEPTED'
          ? `The organizer accepted your sponsorship pitch for ${connection.fest.name}. Contact details are now unlocked.`
          : `Your sponsorship pitch for ${connection.fest.name} was declined.`,
      type: status === 'ACCEPTED' ? 'SUCCESS' : 'WARNING',
      link: '/dashboard',
    })
  );

  res.json({ connection: updated });
});

export default router;

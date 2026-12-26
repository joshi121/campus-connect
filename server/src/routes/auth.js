import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { sendOtpEmail } from '../lib/mailer.js';
import { notifyAdmins, notifyUser, runBackground } from '../lib/notify.js';
import { delCache } from '../lib/cache.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const publicUser = ({ id, name, email, role, college, emailVerified, accountStatus, rejectionReason, organizer, sponsor }) => ({
  id,
  name,
  email,
  role,
  college,
  emailVerified,
  accountStatus,
  rejectionReason,
  organizer,
  sponsor,
});

function hashOtp(code) {
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET || 'cc-otp-secret')
    .update(String(code).trim())
    .digest('hex');
}

function verifyOtpHash(code, storedHash) {
  const computed = Buffer.from(hashOtp(code), 'utf8');
  const stored = Buffer.from(String(storedHash || ''), 'utf8');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

function setSession(res, user) {
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '15d' });
  res.cookie('cc_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 15 * 24 * 60 * 60 * 1000,
  });
  return token;
}

router.post('/send-otp', async (req, res) => {
  try {
    const { email, role } = req.body;
    const normalized = (email || '').trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!['USER', 'ORGANIZER', 'SPONSOR'].includes(role)) {
      return res.status(400).json({ message: 'Invalid account role.' });
    }
    if (role === 'ORGANIZER' && !normalized.endsWith('@mnit.ac.in')) {
      return res.status(400).json({
        message: 'For the initial launch, organizer accounts must use an @mnit.ac.in email address.',
      });
    }

    const exists = await prisma.user.findUnique({
      where: { email: normalized },
      select: { id: true },
    });
    if (exists) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const codeHash = hashOtp(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.emailOtp.upsert({
      where: { email: normalized },
      update: { codeHash, expiresAt, attempts: 0 },
      create: { email: normalized, codeHash, expiresAt },
    });

    const delivery = await sendOtpEmail(normalized, code);
    res.json({
      message:
        delivery.mode === 'console'
          ? 'Verification code generated (check server terminal in dev mode).'
          : 'Verification code sent to your email.',
      deliveryMode: delivery.mode,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not send verification code.' });
  }
});

router.post('/signup', async (req, res) => {
  try {
    const { name, email, password, role, college, otp, profile = {} } = req.body;
    if (!name || !email || !password || !role || !otp) {
      return res.status(400).json({ message: 'Name, email, password, role and OTP code are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    }
    if (!['USER', 'ORGANIZER', 'SPONSOR'].includes(role)) {
      return res.status(400).json({ message: 'Invalid account role.' });
    }

    const normalized = email.trim().toLowerCase();
    if (role === 'ORGANIZER' && !normalized.endsWith('@mnit.ac.in')) {
      return res.status(400).json({
        message: 'For the initial launch, organizer accounts must use an @mnit.ac.in email address.',
      });
    }

    const [exists, otpRecord] = await Promise.all([
      prisma.user.findUnique({ where: { email: normalized }, select: { id: true } }),
      prisma.emailOtp.findUnique({ where: { email: normalized } }),
    ]);

    if (exists) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      return res.status(400).json({ message: 'Verification code has expired. Please request a new one.' });
    }
    if (otpRecord.attempts >= 5) {
      return res.status(429).json({ message: 'Too many invalid attempts. Please request a new code.' });
    }

    if (!verifyOtpHash(otp, otpRecord.codeHash)) {
      await prisma.emailOtp.update({
        where: { email: normalized },
        data: { attempts: { increment: 1 } },
      });
      return res.status(400).json({ message: 'Invalid verification code.' });
    }

    const accountStatus = role === 'USER' ? 'APPROVED' : 'PENDING';
    const [passwordHash] = await Promise.all([
      bcrypt.hash(password, 10),
      prisma.emailOtp.delete({ where: { email: normalized } }),
    ]);

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalized,
        passwordHash,
        role,
        college: college || 'MNIT Jaipur',
        emailVerified: true,
        accountStatus,
        ...(role === 'ORGANIZER'
          ? {
              organizer: {
                create: {
                  committeeName: profile.committeeName || '',
                  phone: profile.phone || '',
                  description: profile.description || '',
                  status: 'PENDING',
                },
              },
            }
          : {}),
        ...(role === 'SPONSOR'
          ? {
              sponsor: {
                create: {
                  companyName: profile.companyName || '',
                  industry: profile.industry || '',
                  website: profile.website || '',
                  phone: profile.phone || '',
                  description: profile.description || '',
                  status: 'PENDING',
                },
              },
            }
          : {}),
      },
      include: { organizer: true, sponsor: true },
    });

    delCache('admin:overview');
    if (role === 'ORGANIZER' || role === 'SPONSOR') {
      const label = role === 'ORGANIZER' ? 'Organizer' : 'Sponsor';
      runBackground(
        Promise.all([
          notifyUser(user.id, {
            title: `${label} request submitted`,
            body: `We will review your request and once verified by our team we will list you as ${label}.`,
            type: 'INFO',
            link: '/dashboard',
          }),
          notifyAdmins({
            title: `New ${label} request`,
            body: `${user.name} (${user.email}) signed up as ${label} and is waiting for approval.`,
            type: 'INFO',
            link: '/dashboard',
          }),
        ])
      );
    }

    const token = setSession(res, user);
    res.status(201).json({ user: publicUser(user), token });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not create your account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email: (email || '').trim().toLowerCase() },
      include: { organizer: true, sponsor: true },
    });
    if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    }
    const token = setSession(res, user);
    res.json({ user: publicUser(user), token });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not sign you in.' });
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('cc_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  });
  res.json({ message: 'Signed out.' });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

export default router;

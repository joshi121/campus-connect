import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';

const [, , emailArg, passwordArg, nameArg] = process.argv;

if (!emailArg || !passwordArg) {
  console.error('Usage: node src/scripts/seedAdmin.js <email> <password> [name]');
  process.exit(1);
}

const email = emailArg.trim().toLowerCase();
const passwordHash = await bcrypt.hash(passwordArg, 12);
const name = (nameArg || 'CampusConnect Admin').trim();

const admin = await prisma.user.upsert({
  where: { email },
  update: {
    name,
    passwordHash,
    role: 'ADMIN',
    emailVerified: true,
    accountStatus: 'APPROVED',
    rejectionReason: null,
  },
  create: {
    name,
    email,
    passwordHash,
    role: 'ADMIN',
    college: 'MNIT Jaipur',
    emailVerified: true,
    accountStatus: 'APPROVED',
  },
});

console.log(`Admin ready: ${admin.email} (${admin.id})`);
await prisma.$disconnect();

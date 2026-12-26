import 'dotenv/config';
import path from 'path';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import authRoutes from './routes/auth.js';
import festRoutes from './routes/fests.js';
import connectionRoutes from './routes/connections.js';
import adminRoutes from './routes/admin.js';
import applicationRoutes from './routes/applications.js';
import notificationRoutes from './routes/notifications.js';
import uploadRoutes from './routes/uploads.js';
import sponsorRoutes from './routes/sponsors.js';
import userRoutes from './routes/users.js';

const app = express();
app.use(compression());
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(
  morgan(process.env.NODE_ENV === 'production' ? 'tiny' : 'dev', {
    skip: (req) => req.path === '/api/health',
  })
);
app.use(
  '/uploads',
  express.static(path.resolve('uploads'), {
    maxAge: '7d',
    immutable: true,
  })
);

app.get('/api/health', (_req, res) =>
  res.json({ status: 'ok', service: 'CampusConnect API' })
);
app.use('/api/auth', authRoutes);
app.use('/api/fests', festRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/sponsors', sponsorRoutes);
app.use('/api/users', userRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: err.message || 'Unexpected server error.' });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`CampusConnect API listening on ${port}`));

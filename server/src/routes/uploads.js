import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';

const uploadDir = path.resolve('uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').slice(0, 12);
    const safe = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, safe);
  },
});

const ALLOWED_DOC_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const upload = multer({
  storage,
  limits: { fileSize: 30 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype.startsWith('image/') ||
      file.mimetype.startsWith('video/') ||
      ALLOWED_DOC_TYPES.has(file.mimetype)
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only image, video, PDF, Word, or PowerPoint files are allowed.'));
    }
  },
});

const router = Router();

router.post('/', requireAuth, upload.array('files', 8), (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const urls = (req.files || []).map((f) => `${baseUrl}/uploads/${f.filename}`);
  res.status(201).json({ urls });
});

export default router;

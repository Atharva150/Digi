import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { ALLOWED_MIME_TYPES } from '../config/constants.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, UPLOADS_DIR);
  },
  filename(_req, file, cb) {
    const allowedExts = ALLOWED_MIME_TYPES[file.mimetype] || [];
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = allowedExts.includes(ext) ? ext : allowedExts[0] || '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  }
});

function fileFilter(_req, file, cb) {
  const allowedExts = ALLOWED_MIME_TYPES[file.mimetype];
  if (!allowedExts) {
    return cb(new AppError('Only PDF, JPG, and PNG files are allowed.', 400));
  }
  const ext = path.extname(file.originalname).toLowerCase();
  if (!allowedExts.includes(ext)) {
    return cb(new AppError('File extension does not match its declared file type.', 400));
  }
  return cb(null, true);
}

export const uploadDocumentFile = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.MAX_FILE_SIZE_BYTES,
    files: 1
  }
});

const MAGIC_SIGNATURES = {
  'application/pdf': (buf) => buf.subarray(0, 5).toString('ascii') === '%PDF-',
  'image/jpeg': (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  'image/png': (buf) =>
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
};

export async function verifyMagicBytesAndHash(filePath, mimeType) {
  const fileBuffer = await fsp.readFile(filePath);
  const validator = MAGIC_SIGNATURES[mimeType];
  if (!validator || !validator(fileBuffer)) {
    throw new AppError(
      'Uploaded file contents do not match a valid PDF, JPG, or PNG signature.',
      400
    );
  }
  const sha256Hash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
  return { sha256Hash };
}

export async function safeRemoveFile(filePath) {
  if (!filePath) return;
  try {
    await fsp.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Failed to remove file:', filePath, err.message);
    }
  }
}

import multer from 'multer';
import { env } from '../config/env.js';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: `File exceeds the maximum allowed size of ${env.MAX_FILE_SIZE_MB} MB.`
      });
    }
    return res.status(400).json({ error: err.message });
  }

  if (err?.message?.includes('not allowed by CORS')) {
    return res.status(403).json({ error: err.message });
  }

  const statusCode = err.statusCode || 500;
  const payload = {
    error: err.isOperational ? err.message : 'Internal server error'
  };

  if (err.details) {
    payload.details = err.details;
  }

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  return res.status(statusCode).json(payload);
}

import { z } from 'zod';

export const createShareSchema = z.object({
  documentId: z.string().uuid('Invalid document ID'),
  expiresInMinutes: z.coerce
    .number()
    .int()
    .min(1, 'Expiration must be at least 1 minute')
    .max(43200, 'Expiration cannot exceed 30 days (43,200 minutes)')
    .default(60),
  label: z
    .string()
    .trim()
    .max(80, 'Label cannot exceed 80 characters')
    .optional()
    .or(z.literal(''))
});

export const shareIdParamSchema = z.object({
  id: z.string().uuid('Invalid share link ID')
});

export const shareTokenParamSchema = z.object({
  token: z.string().trim().min(16, 'Invalid share token').max(128)
});

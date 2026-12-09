import { z } from 'zod';
import { CATEGORY_KEYS, VERIFICATION_STATUS } from '../config/constants.js';

export const uploadDocumentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Document title must be at least 2 characters')
    .max(120, 'Document title cannot exceed 120 characters'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
  category: z.enum(CATEGORY_KEYS, {
    errorMap: () => ({ message: 'Invalid document category selected' })
  })
});

export const updateDocumentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Document title must be at least 2 characters')
    .max(120)
    .optional(),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal('')),
  category: z
    .enum(CATEGORY_KEYS, {
      errorMap: () => ({ message: 'Invalid document category selected' })
    })
    .optional()
});

export const listDocumentsQuerySchema = z.object({
  category: z.enum(CATEGORY_KEYS).optional(),
  verificationStatus: z.enum([VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.UNVERIFIED]).optional(),
  search: z.string().trim().max(100).optional()
});

export const updateVerificationSchema = z.object({
  status: z.enum([VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.UNVERIFIED], {
    errorMap: () => ({ message: 'Status must be VERIFIED or UNVERIFIED' })
  }),
  note: z
    .string()
    .trim()
    .max(300, 'Verification note cannot exceed 300 characters')
    .optional()
    .or(z.literal(''))
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid document ID format')
});

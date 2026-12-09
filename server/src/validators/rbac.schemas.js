import { z } from 'zod';
import { ROLE_KEYS } from '../config/rbac.js';

export const grantVerifierAccessSchema = z.object({
  documentId: z.string().uuid('Invalid document ID'),
  verifierEmail: z.string().trim().toLowerCase().email('Valid verifier email is required'),
  canVerify: z.boolean().default(true),
  expiresInMinutes: z.coerce
    .number()
    .int()
    .min(1, 'Expiration must be at least 1 minute')
    .max(43200, 'Expiration cannot exceed 30 days')
    .optional()
    .nullable(),
  note: z.string().trim().max(300).optional().or(z.literal(''))
});

export const uuidIdParamSchema = z.object({
  id: z.string().uuid('Invalid ID format')
});

export const submitReportSchema = z.object({
  documentId: z.string().uuid('Invalid document ID').optional().nullable(),
  reason: z
    .string()
    .trim()
    .min(3, 'Reason must be at least 3 characters')
    .max(120, 'Reason cannot exceed 120 characters'),
  details: z.string().trim().max(1000).optional().or(z.literal(''))
});

export const adminUpdateUserSchema = z
  .object({
    role: z.enum(ROLE_KEYS).optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => data.role !== undefined || data.isActive !== undefined, {
    message: 'Provide role or isActive to update'
  });

export const adminUserListQuerySchema = z.object({
  role: z.enum(ROLE_KEYS).optional(),
  search: z.string().trim().max(100).optional()
});

export const REPORT_STATUSES = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED'];

export const adminInvestigateReportSchema = z.object({
  status: z.enum(REPORT_STATUSES),
  resolutionNote: z.string().trim().max(500).optional().or(z.literal(''))
});

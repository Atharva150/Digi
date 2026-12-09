import { prisma } from '../config/prisma.js';

export async function recordAuditLog({
  actor = null,
  action,
  targetType,
  targetId = null,
  details = null
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: actor?.id || null,
        actorEmail: actor?.email || 'system',
        actorRole: actor?.role || 'SYSTEM',
        action,
        targetType,
        targetId,
        details
      }
    });
  } catch (err) {
    console.error('[AuditLog Error]', err.message);
  }
}

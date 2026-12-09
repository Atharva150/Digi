import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';

export async function submitReport(req, res, next) {
  try {
    const { documentId, reason, details } = req.body;

    if (documentId) {
      const doc = await prisma.document.findUnique({ where: { id: documentId } });
      if (!doc) {
        throw new AppError('Referenced document does not exist.', 404);
      }
    }

    const report = await prisma.report.create({
      data: {
        reporterId: req.user.id,
        documentId: documentId || null,
        reason,
        details: details || null,
        status: 'OPEN'
      },
      include: {
        document: {
          select: { id: true, title: true, category: true }
        }
      }
    });

    await recordAuditLog({
      actor: req.user,
      action: 'REPORT_SUBMITTED',
      targetType: 'Report',
      targetId: report.id,
      details: `Reason: ${reason}`
    });

    return res.status(201).json({
      message: 'Report submitted for administrator investigation.',
      report
    });
  } catch (err) {
    return next(err);
  }
}

export async function listMyReports(req, res, next) {
  try {
    const reports = await prisma.report.findMany({
      where: { reporterId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        document: {
          select: { id: true, title: true, category: true }
        },
        investigatedBy: {
          select: { id: true, fullName: true, email: true }
        }
      }
    });
    return res.json({ reports });
  } catch (err) {
    return next(err);
  }
}

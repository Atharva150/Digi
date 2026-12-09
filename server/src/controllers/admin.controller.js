import { prisma } from '../config/prisma.js';
import { ROLES } from '../config/rbac.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { sanitizeUser } from './auth.controller.js';

export async function getAdminOverview(_req, res, next) {
  try {
    const now = new Date();
    const [
      totalUsers,
      activeUsers,
      roleGroups,
      totalDocuments,
      verifiedDocuments,
      activeShareLinks,
      activeVerifierGrants,
      openReports,
      recentAuditLogs
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.user.groupBy({
        by: ['role'],
        _count: { _all: true }
      }),
      prisma.document.count(),
      prisma.document.count({ where: { verificationStatus: 'VERIFIED' } }),
      prisma.shareLink.count({ where: { revokedAt: null, expiresAt: { gt: now } } }),
      prisma.verifierAccess.count({
        where: {
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }]
        }
      }),
      prisma.report.count({ where: { status: { in: ['OPEN', 'UNDER_REVIEW'] } } }),
      prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 })
    ]);

    const roleCounts = Object.fromEntries(
      Object.values(ROLES).map((r) => [r, 0])
    );
    for (const g of roleGroups) {
      roleCounts[g.role] = g._count._all;
    }

    return res.json({
      stats: {
        totalUsers,
        activeUsers,
        suspendedUsers: totalUsers - activeUsers,
        roleCounts,
        totalDocuments,
        verifiedDocuments,
        activeShareLinks,
        activeVerifierGrants,
        openReports
      },
      recentAuditLogs
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAllUsers(req, res, next) {
  try {
    const { role, search } = req.query;
    const where = {};
    if (role) where.role = role;
    if (search) {
      where.OR = [
        { fullName: { contains: search } },
        { email: { contains: search } }
      ];
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            documents: true,
            verifierGrantsReceived: true,
            reportsSubmitted: true
          }
        }
      }
    });

    return res.json({
      users: users.map((u) => ({
        ...sanitizeUser(u),
        counts: u._count
      }))
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserAccountByAdmin(req, res, next) {
  try {
    const targetId = req.params.id;
    const { role, isActive } = req.body;

    if (targetId === req.user.id) {
      if (isActive === false) {
        throw new AppError('Administrators cannot suspend their own account.', 400);
      }
      if (role && role !== ROLES.ADMIN) {
        throw new AppError('Administrators cannot demote their own role.', 400);
      }
    }

    const existing = await prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) {
      throw new AppError('User account not found.', 404);
    }

    const data = {};
    if (role !== undefined) data.role = role;
    if (isActive !== undefined) data.isActive = isActive;

    const updated = await prisma.user.update({
      where: { id: targetId },
      data
    });

    await recordAuditLog({
      actor: req.user,
      action: 'ADMIN_USER_UPDATED',
      targetType: 'User',
      targetId: updated.id,
      details: `Updated ${updated.email}: role=${updated.role}, isActive=${updated.isActive}`
    });

    return res.json({
      message: 'User account updated.',
      user: sanitizeUser(updated)
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAllReports(req, res, next) {
  try {
    const where = {};
    if (req.query.status) {
      where.status = String(req.query.status);
    }

    const reports = await prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        reporter: {
          select: { id: true, fullName: true, email: true, role: true }
        },
        investigatedBy: {
          select: { id: true, fullName: true, email: true }
        },
        document: {
          select: {
            id: true,
            title: true,
            category: true,
            verificationStatus: true,
            user: { select: { id: true, fullName: true, email: true } }
          }
        }
      }
    });

    return res.json({ reports });
  } catch (err) {
    return next(err);
  }
}

export async function investigateReport(req, res, next) {
  try {
    const { status, resolutionNote } = req.body;
    const existing = await prisma.report.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      throw new AppError('Report not found.', 404);
    }

    const isClosed = status === 'RESOLVED' || status === 'DISMISSED';
    const updated = await prisma.report.update({
      where: { id: existing.id },
      data: {
        status,
        resolutionNote: resolutionNote !== undefined ? resolutionNote || null : existing.resolutionNote,
        investigatedById: req.user.id,
        resolvedAt: isClosed ? new Date() : null
      },
      include: {
        reporter: { select: { id: true, fullName: true, email: true, role: true } },
        investigatedBy: { select: { id: true, fullName: true, email: true } },
        document: { select: { id: true, title: true, category: true } }
      }
    });

    await recordAuditLog({
      actor: req.user,
      action: 'ADMIN_REPORT_INVESTIGATED',
      targetType: 'Report',
      targetId: updated.id,
      details: `Set report status to ${status}`
    });

    return res.json({
      message: `Report updated to ${status}.`,
      report: updated
    });
  } catch (err) {
    return next(err);
  }
}

export async function listSystemShareRecords(_req, res, next) {
  try {
    const now = new Date();
    const shares = await prisma.shareLink.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        document: { select: { id: true, title: true, category: true } }
      }
    });

    return res.json({
      shareLinks: shares.map((s) => ({
        id: s.id,
        label: s.label,
        accessCount: s.accessCount,
        expiresAt: s.expiresAt,
        revokedAt: s.revokedAt,
        createdAt: s.createdAt,
        status: s.revokedAt ? 'REVOKED' : s.expiresAt <= now ? 'EXPIRED' : 'ACTIVE',
        owner: s.user,
        document: s.document
      }))
    });
  } catch (err) {
    return next(err);
  }
}

export async function adminRevokeShareLink(req, res, next) {
  try {
    const share = await prisma.shareLink.findUnique({ where: { id: req.params.id } });
    if (!share) {
      throw new AppError('Share link not found.', 404);
    }

    const updated = await prisma.shareLink.update({
      where: { id: share.id },
      data: { revokedAt: share.revokedAt || new Date() }
    });

    await recordAuditLog({
      actor: req.user,
      action: 'ADMIN_SHARE_REVOKED',
      targetType: 'ShareLink',
      targetId: updated.id,
      details: `System-level revocation of share link for document ${updated.documentId}`
    });

    return res.json({ message: 'Share link revoked by administrator.', shareLink: updated });
  } catch (err) {
    return next(err);
  }
}

export async function listSystemAuditLogs(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit
    });
    return res.json({ auditLogs: logs });
  } catch (err) {
    return next(err);
  }
}

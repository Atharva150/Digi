import { CATEGORY_KEYS, DOCUMENT_CATEGORIES, VERIFICATION_STATUS } from '../config/constants.js';
import { prisma } from '../config/prisma.js';
import { ROLES } from '../config/rbac.js';
import { formatDocument } from './document.controller.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const userId = req.user.id;
    const role = req.user.role;
    const now = new Date();

    if (role === ROLES.VERIFIER) {
      const grants = await prisma.verifierAccess.findMany({
        where: {
          verifierId: userId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }]
        },
        orderBy: { createdAt: 'desc' },
        include: {
          grantedBy: { select: { id: true, fullName: true, email: true } },
          document: true
        }
      });

      const verifiedAssigned = grants.filter(
        (g) => g.document.verificationStatus === VERIFICATION_STATUS.VERIFIED
      ).length;

      return res.json({
        role,
        stats: {
          assignedDocuments: grants.length,
          verifiedDocuments: verifiedAssigned,
          unverifiedDocuments: grants.length - verifiedAssigned,
          verifiableDocuments: grants.filter((g) => g.canVerify).length
        },
        recentAssigned: grants.slice(0, 5).map((g) => ({
          grantId: g.id,
          canVerify: g.canVerify,
          expiresAt: g.expiresAt,
          grantedBy: g.grantedBy,
          document: formatDocument(g.document)
        }))
      });
    }

    if (role === ROLES.ADMIN) {
      const [totalUsers, activeUsers, totalDocuments, openReports, activeShareLinks] =
        await Promise.all([
          prisma.user.count(),
          prisma.user.count({ where: { isActive: true } }),
          prisma.document.count(),
          prisma.report.count({ where: { status: { in: ['OPEN', 'UNDER_REVIEW'] } } }),
          prisma.shareLink.count({ where: { revokedAt: null, expiresAt: { gt: now } } })
        ]);

      return res.json({
        role,
        stats: {
          totalUsers,
          activeUsers,
          totalDocuments,
          openReports,
          activeShareLinks
        }
      });
    }

    const [
      totalDocuments,
      categoryCounts,
      verifiedCount,
      activeShareCount,
      activeVerifierGrants,
      recentDocs
    ] = await Promise.all([
      prisma.document.count({ where: { userId } }),
      prisma.document.groupBy({
        by: ['category'],
        where: { userId },
        _count: { _all: true }
      }),
      prisma.document.count({
        where: { userId, verificationStatus: VERIFICATION_STATUS.VERIFIED }
      }),
      prisma.shareLink.count({
        where: {
          userId,
          revokedAt: null,
          expiresAt: { gt: now }
        }
      }),
      prisma.verifierAccess.count({
        where: {
          grantedById: userId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }]
        }
      }),
      prisma.document.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5
      })
    ]);

    const countMap = Object.fromEntries(categoryCounts.map((c) => [c.category, c._count._all]));
    const categories = CATEGORY_KEYS.map((key) => ({
      ...DOCUMENT_CATEGORIES[key],
      count: countMap[key] || 0
    }));

    return res.json({
      role,
      stats: {
        totalDocuments,
        verifiedDocuments: verifiedCount,
        unverifiedDocuments: totalDocuments - verifiedCount,
        activeShareLinks: activeShareCount,
        activeVerifierGrants
      },
      categories,
      recentDocuments: recentDocs.map(formatDocument)
    });
  } catch (err) {
    return next(err);
  }
}
